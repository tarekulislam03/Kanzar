import React from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUserWithRole } from '@/lib/auth'
import { getPool } from '@/lib/db'
import AdminOffersClient, {
  type AdminCatalogRow,
  type AdminLeadRow,
  type AdminOfferRow,
} from '@/components/coupons/AdminOffersClient'

export const dynamic = 'force-dynamic'

export default async function AdminOffersPage() {
  const session = await getCurrentUserWithRole()
  if (!session) {
    redirect('/login?next=/admin/offers')
  }

  if (session.profile.role !== 'admin') {
    return (
      <section className="py-16 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white border border-[#999999] p-6 text-center space-y-3">
          <h1 className="text-lg font-bold text-[#111111]">Admin Access Required</h1>
          <p className="text-xs text-[#555555]">
            Your account ({session.profile.email}) does not have administrator privileges.
          </p>
          <Link
            href="/coupons"
            className="inline-block px-4 py-2 bg-[#111111] text-white text-xs font-semibold"
          >
            Back to Privileges
          </Link>
        </div>
      </section>
    )
  }

  const pool = getPool()
  const [offersRes, leadsRes, catalogRes] = await Promise.all([
    pool.query<AdminOfferRow>(
      `SELECT
         o.*,
         COUNT(c.id)::int AS claimed_count,
         COUNT(c.id) FILTER (WHERE c.status = 'used')::int AS redeemed_count
       FROM public.offers o
       LEFT JOIN public.coupons c ON c.offer_id = o.id
       GROUP BY o.id
       ORDER BY o.created_at DESC`
    ),
    pool.query<AdminLeadRow>(
      `SELECT
         l.id,
         l.full_name,
         l.whatsapp_no,
         l.date_of_birth::text,
         l.anniversary_date::text,
         l.address,
         l.consent_offers,
         l.consent_privacy,
         l.created_at,
         COUNT(c.id)::int AS coupons_claimed,
         COUNT(c.id) FILTER (WHERE c.status = 'used')::int AS coupons_used
       FROM public.customer_leads l
       LEFT JOIN public.coupons c ON c.customer_phone = l.whatsapp_no
       GROUP BY l.id
       ORDER BY l.created_at DESC
       LIMIT 200`
    ),
    pool.query<AdminCatalogRow>(
      `SELECT * FROM public.catalog_items ORDER BY created_at DESC`
    ),
  ])

  return (
    <AdminOffersClient
      adminEmail={session.profile.email || session.user.email || ''}
      initialOffers={offersRes.rows}
      initialLeads={leadsRes.rows}
      initialCatalogItems={catalogRes.rows}
    />
  )
}
