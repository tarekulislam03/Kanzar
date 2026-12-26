'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth/client'

interface LoginFormProps {
  nextPath?: string
}

export default function LoginForm({ nextPath = '/coupons' }: LoginFormProps) {
  const router = useRouter()
  const [mode, setMode] = useState<'signin' | 'signup' | 'verify'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const safeNext = nextPath.startsWith('/') ? nextPath : '/coupons'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setLoading(true)

    try {
      if (mode === 'signin') {
        const { error: signInError } = await authClient.signIn.email({
          email: email.trim(),
          password,
        })

        if (signInError) {
          const code = (signInError as { code?: string }).code
          const msg = signInError.message || ''
          if (code === 'EMAIL_NOT_VERIFIED' || msg.toLowerCase().includes('not verified')) {
            await authClient.emailOtp.sendVerificationOtp({
              email: email.trim(),
              type: 'email-verification',
            })
            setMode('verify')
            setNotice('Your email is not verified yet. We sent a 6-digit verification code to your inbox.')
            return
          }
          setError(msg || 'Invalid email or password.')
          return
        }

        router.replace(safeNext)
      } else if (mode === 'signup') {
        const { data, error: signUpError } = await authClient.signUp.email({
          email: email.trim(),
          password,
          name: fullName.trim() || email.trim().split('@')[0],
        })

        if (signUpError) {
          setError(signUpError.message || 'Could not create account.')
          return
        }

        if (data?.user && !data.user.emailVerified && !data.token) {
          setMode('verify')
          setNotice('We sent a 6-digit verification code to your email. Enter it below to continue.')
          return
        }

        if (data?.user) {
          router.push(safeNext)
          router.refresh()
        } else {
          setMode('verify')
          setNotice('Please enter the 6-digit verification code sent to your email.')
        }
      } else {
        const { error: verifyError } = await authClient.emailOtp.verifyEmail({
          email: email.trim(),
          otp: otp.trim(),
        })

        if (verifyError) {
          setError(verifyError.message || 'Invalid or expired verification code.')
          return
        }

        // Sign in automatically if password is present, otherwise return to sign-in
        if (password) {
          const { error: signInError } = await authClient.signIn.email({
            email: email.trim(),
            password,
          })
          if (!signInError) {
            router.push(safeNext)
            router.refresh()
            return
          }
        }

        setNotice('Email verified! You can now sign in.')
        setMode('signin')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate.')
    } finally {
      setLoading(false)
    }
  }

  const handleResendOtp = async () => {
    setError(null)
    setNotice(null)
    setResending(true)
    try {
      const { error: resendError } = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: 'email-verification',
      })
      if (resendError) {
        setError(resendError.message || 'Could not resend verification code.')
        return
      }
      setNotice('A new 6-digit verification code has been sent to your email.')
    } finally {
      setResending(false)
    }
  }

  const handleGoogleSignIn = async () => {
    setError(null)
    setNotice(null)
    setGoogleLoading(true)
    try {
      const { error: oauthError } = await authClient.signIn.social({
        provider: 'google',
        callbackURL: safeNext,
      })
      if (oauthError) {
        setError(oauthError.message || 'Could not start Google sign-in.')
        setGoogleLoading(false)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with Google.')
      setGoogleLoading(false)
    }
  }

  return (
    <div className="w-full max-w-sm mx-auto bg-white border border-[#999999] p-6">
      <div className="mb-5 border-b border-[#CCCCCC] pb-3">
        <h1 className="text-lg font-bold text-[#111111]">
          {mode === 'signin'
            ? 'Sign In'
            : mode === 'signup'
              ? 'Create Account'
              : 'Verify Email'}
        </h1>
        <p className="text-xs text-[#555555] mt-1">
          {mode === 'signin'
            ? 'Sign in to access admin or staff tools.'
            : mode === 'signup'
              ? 'Register an account.'
              : `Enter the 6-digit code sent to ${email}.`}
        </p>
      </div>

      {/* Mode Switch */}
      {mode !== 'verify' && (
        <>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className="w-full mb-4 py-2 px-3 border border-[#999999] bg-[#F5F5F5] hover:bg-[#EAEAEA] text-xs text-[#111111] font-medium flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <span>{googleLoading ? 'Connecting...' : 'Continue with Google'}</span>
          </button>

          <div className="relative flex items-center justify-center mb-4">
            <div className="border-t border-[#CCCCCC] w-full" />
            <span className="bg-white px-2 text-[11px] text-[#555555] shrink-0">
              or
            </span>
            <div className="border-t border-[#CCCCCC] w-full" />
          </div>

          <div className="grid grid-cols-2 border border-[#999999] mb-5 bg-[#F5F5F5]">
            <button
              type="button"
              onClick={() => {
                setMode('signin')
                setError(null)
                setNotice(null)
              }}
              className={`py-1.5 text-xs ${
                mode === 'signin'
                  ? 'bg-[#111111] text-white font-semibold'
                  : 'text-[#111111] hover:bg-[#EAEAEA]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup')
                setError(null)
                setNotice(null)
              }}
              className={`py-1.5 text-xs border-l border-[#999999] ${
                mode === 'signup'
                  ? 'bg-[#111111] text-white font-semibold'
                  : 'text-[#111111] hover:bg-[#EAEAEA]'
              }`}
            >
              Register
            </button>
          </div>
        </>
      )}

      {error && (
        <div className="mb-4 border border-[#991B1B] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      {notice && (
        <div className="mb-4 border border-[#999999] bg-[#F5F5F5] px-3 py-2 text-xs text-[#111111]">
          {notice}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        {mode === 'verify' ? (
          <>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">
                6-Digit Verification Code *
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="w-full bg-white border border-[#999999] px-2.5 py-2 font-mono text-sm tracking-[0.25em] text-[#111111] focus:outline-none focus:border-[#111111]"
              />
            </div>

            <button
              type="submit"
              disabled={loading || otp.trim().length < 4}
              className="w-full py-2 bg-[#111111] text-white text-xs font-semibold hover:bg-[#333333] disabled:opacity-60"
            >
              {loading ? 'Verifying...' : 'Verify Email'}
            </button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resending}
                className="underline text-[#111111] disabled:opacity-50"
              >
                {resending ? 'Sending...' : 'Resend Code'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signin')
                  setError(null)
                  setNotice(null)
                }}
                className="underline text-[#555555] hover:text-[#111111]"
              >
                Back to Sign In
              </button>
            </div>
          </>
        ) : (
          <>
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full bg-white border border-[#999999] px-2.5 py-2 text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-white border border-[#999999] px-2.5 py-2 text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">
                Password *
              </label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-white border border-[#999999] px-2.5 py-2 text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 bg-[#111111] text-white text-xs font-semibold hover:bg-[#333333] disabled:opacity-60"
            >
              {loading ? 'Please wait...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          </>
        )}
      </form>
    </div>
  )
}
