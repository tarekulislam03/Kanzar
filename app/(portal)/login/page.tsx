import React from 'react'
import { redirect } from 'next/navigation'
import LoginForm from '@/components/auth/LoginForm'
import { getCurrentUserWithRole } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const { next } = await searchParams
  const session = await getCurrentUserWithRole()

  if (session) {
    const defaultDest =
      session.profile.role === 'admin'
        ? '/admin/offers'
        : session.profile.role === 'staff'
          ? '/staff/redeem'
          : '/coupons'
    const safeNext = next && next.startsWith('/') ? next : defaultDest
    redirect(safeNext)
  }

  return (
    <section className="py-12 sm:py-16 px-4 sm:px-6 flex items-center justify-center">
      <LoginForm nextPath={next || '/admin/offers'} />
    </section>
  )
}
