import React from 'react'
import { getCurrentUserWithRole } from '@/lib/auth'
import { getPool } from '@/lib/db'
import CouponsClient, { type OfferRow } from '@/components/coupons/CouponsClient'

export const dynamic = 'force-dynamic'

export default async function CouponsPage() {
  const session = await getCurrentUserWithRole()
  const pool = getPool()
  const nowIso = new Date().toISOString()

  const { rows: offers } = await pool.query<OfferRow>(
    `SELECT id, title, description, discount_type, discount_value, valid_from, valid_until, is_active
     FROM public.offers
     WHERE is_active = true AND valid_from <= $1 AND valid_until > $1
     ORDER BY created_at DESC`,
    [nowIso]
  )

  return (
    <CouponsClient
      userRole={session?.profile.role ?? null}
      initialOffers={offers}
    />
  )
}
