'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth/client'

export default function SignOutButton() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleSignOut = async () => {
    setLoading(true)
    try {
      await authClient.signOut()
      router.replace('/login')
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      className="px-3 py-1.5 border border-[#999999] bg-white text-xs text-[#111111] hover:bg-[#EAEAEA] disabled:opacity-60"
    >
      {loading ? 'Signing out...' : 'Sign Out'}
    </button>
  )
}
