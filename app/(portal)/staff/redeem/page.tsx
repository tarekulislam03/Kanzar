import React from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUserWithRole } from '@/lib/auth'
import StaffRedeemClient from '@/components/coupons/StaffRedeemClient'

export const dynamic = 'force-dynamic'

export default async function StaffRedeemPage() {
  const session = await getCurrentUserWithRole()
  if (!session) {
    redirect('/login?next=/staff/redeem')
  }

  if (session.profile.role !== 'staff' && session.profile.role !== 'admin') {
    return (
      <section className="py-16 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white border border-[#999999] p-6 text-center space-y-3">
          <h1 className="text-lg font-bold text-[#111111]">Staff Access Required</h1>
          <p className="text-xs text-[#555555]">
            Your account ({session.profile.email}) does not have staff redemption privileges.
          </p>
          <Link
            href="/coupons"
            className="inline-block px-4 py-2 bg-[#111111] text-white text-xs font-semibold"
          >
            Back to My Coupons
          </Link>
        </div>
      </section>
    )
  }

  return (
    <StaffRedeemClient
      staffEmail={session.profile.email || session.user.email || ''}
      isAdmin={session.profile.role === 'admin'}
    />
  )
}
