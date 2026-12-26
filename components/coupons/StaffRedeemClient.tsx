'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import SignOutButton from './SignOutButton'

interface RedeemResponse {
  result: 'redeemed' | 'invalid' | 'already_used' | 'expired' | 'unauthorized' | 'error'
  message: string
  coupon?: {
    code: string
    customer_name?: string
    customer_phone?: string
    expires_at?: string
    used_at?: string
    offer_title?: string
    discount_type?: 'percentage' | 'fixed'
    discount_value?: number
  }
}

export default function StaffRedeemClient({
  staffEmail,
  isAdmin,
}: {
  staffEmail: string
  isAdmin: boolean
}) {
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [outcome, setOutcome] = useState<RedeemResponse | null>(null)

  const redeemCode = async (rawCode: string) => {
    const trimmed = rawCode.trim().toUpperCase()
    if (!trimmed) return

    setLoading(true)
    setOutcome(null)

    try {
      const res = await fetch('/api/coupons/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed }),
      })
      const data: RedeemResponse = await res.json()
      setOutcome(data)
    } catch {
      setOutcome({
        result: 'error',
        message: 'Network error while verifying coupon.',
      })
    } finally {
      setLoading(false)
    }
  }

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await redeemCode(code)
  }

  const discountLabel =
    outcome?.coupon?.discount_type && outcome.coupon.discount_value !== undefined
      ? outcome.coupon.discount_type === 'percentage'
        ? `${Number(outcome.coupon.discount_value)}% Off`
        : `₹${Number(outcome.coupon.discount_value).toLocaleString('en-IN')} Off`
      : null

  return (
    <div className="max-w-2xl mx-auto px-4 py-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#CCCCCC] pb-3 mb-5">
        <div>
          <h1 className="text-lg font-bold text-[#111111]">Staff Redeem Coupon</h1>
          <p className="text-xs text-[#555555]">
            Staff: <span className="font-semibold text-[#111111]">{staffEmail}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {isAdmin && (
            <Link
              href="/admin/offers"
              className="px-3 py-1.5 border border-[#999999] bg-white text-[#111111] hover:bg-[#EAEAEA]"
            >
              Admin Offers
            </Link>
          )}
          <SignOutButton />
        </div>
      </div>

      {/* Manual Input Card */}
      <div className="bg-white border border-[#999999] p-4 space-y-4">
        <div className="border-b border-[#CCCCCC] pb-3">
          <h2 className="text-sm font-bold text-[#111111]">Enter Coupon Code</h2>
          <p className="text-xs text-[#555555]">Each coupon can only be redeemed once.</p>
        </div>

        <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="KNZ-XXXXX"
            className="flex-1 bg-white border border-[#999999] px-3 py-2 font-mono text-sm tracking-wider text-[#111111] uppercase focus:outline-none focus:border-[#111111]"
          />
          <button
            type="submit"
            disabled={loading || !code.trim()}
            className="px-5 py-2 bg-[#111111] text-white text-xs font-semibold hover:bg-[#333333] disabled:opacity-50"
          >
            {loading ? 'Verifying...' : 'Redeem Now'}
          </button>
        </form>
      </div>

      {/* Outcome Banner */}
      {outcome && (
        <div
          className={`mt-4 border p-4 ${
            outcome.result === 'redeemed'
              ? 'bg-[#F0FDF4] border-[#166534] text-[#111111]'
              : 'bg-[#FEF2F2] border-[#991B1B] text-[#111111]'
          }`}
        >
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase">
              {outcome.result === 'redeemed'
                ? 'Valid — Redeemed'
                : outcome.result === 'already_used'
                  ? 'Already Used'
                  : outcome.result === 'expired'
                    ? 'Expired'
                    : 'Invalid'}
            </div>
            <p className="text-sm font-semibold">{outcome.message}</p>

            {outcome.coupon && (
              <div className="pt-2 mt-2 border-t border-[#CCCCCC] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[#555555] block">Code</span>
                  <span className="font-mono font-bold">{outcome.coupon.code}</span>
                </div>
                {outcome.coupon.offer_title && (
                  <div>
                    <span className="text-[#555555] block">Offer</span>
                    <span>
                      {outcome.coupon.offer_title}
                      {discountLabel ? ` (${discountLabel})` : ''}
                    </span>
                  </div>
                )}
                {outcome.coupon.customer_name && (
                  <div>
                    <span className="text-[#555555] block">Customer</span>
                    <span>
                      {outcome.coupon.customer_name}
                      {outcome.coupon.customer_phone ? ` · ${outcome.coupon.customer_phone}` : ''}
                    </span>
                  </div>
                )}
                {outcome.coupon.used_at && (
                  <div>
                    <span className="text-[#555555] block">Used At</span>
                    <span>{new Date(outcome.coupon.used_at).toLocaleString('en-IN')}</span>
                  </div>
                )}
                {outcome.coupon.expires_at && outcome.result === 'expired' && (
                  <div>
                    <span className="text-[#555555] block">Expired On</span>
                    <span>{new Date(outcome.coupon.expires_at).toLocaleString('en-IN')}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
