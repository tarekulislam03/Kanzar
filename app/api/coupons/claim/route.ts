import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { getCurrentUserWithRole } from '@/lib/auth'
import { getPool } from '@/lib/db'

function generateCouponCode(): string {
  const num = crypto.randomInt(10000, 100000)
  return `KNZ-${num}`
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+/, '')
  if (digits.length === 10) return `+91${digits}`
  if (digits.length > 10) return `+${digits}`
  return digits
}

export async function POST(request: Request) {
  let body: {
    offerId?: string
    leadId?: string
    customerName?: string
    customerPhone?: string
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const offerId = body.offerId?.trim()
  const leadId = body.leadId?.trim() || null
  let customerName = body.customerName?.trim() || ''
  let customerPhone = body.customerPhone ? normalizePhone(body.customerPhone.trim()) : ''

  const session = await getCurrentUserWithRole()
  const pool = getPool()

  // Verify either a valid customer lead OR an authenticated session
  if (leadId) {
    const { rows: leadRows } = await pool.query(
      `SELECT id, full_name, whatsapp_no FROM public.customer_leads WHERE id = $1`,
      [leadId]
    )
    const lead = leadRows[0]
    if (!lead) {
      return NextResponse.json(
        { error: 'Please submit your details form first.' },
        { status: 400 }
      )
    }
    customerName = lead.full_name
    customerPhone = lead.whatsapp_no
  } else if (!session) {
    return NextResponse.json(
      { error: 'Please submit your details form first to redeem an offer.' },
      { status: 401 }
    )
  }

  if (!offerId || !customerName || !customerPhone) {
    return NextResponse.json(
      { error: 'Please provide your name, WhatsApp number, and select an offer.' },
      { status: 400 }
    )
  }

  const { rows: offerRows } = await pool.query(
    `SELECT * FROM public.offers WHERE id = $1`,
    [offerId]
  )
  const offer = offerRows[0]

  if (!offer) {
    return NextResponse.json({ error: 'Offer not found.' }, { status: 404 })
  }

  const now = new Date()
  if (!offer.is_active || new Date(offer.valid_from) > now || new Date(offer.valid_until) <= now) {
    return NextResponse.json(
      { error: 'This offer is not currently active or has expired.' },
      { status: 400 }
    )
  }

  // Enforce one coupon per customer (WhatsApp number) per offer
  const { rows: existingRows } = await pool.query(
    `SELECT * FROM public.coupons WHERE offer_id = $1 AND customer_phone = $2`,
    [offerId, customerPhone]
  )

  if (existingRows[0]) {
    return NextResponse.json({ coupon: existingRows[0], alreadyClaimed: true })
  }

  const insertSql = `INSERT INTO public.coupons (offer_id, user_id, lead_id, code, customer_name, customer_phone, expires_at, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'active')
       RETURNING *`
  const makeInsertParams = () => [
    offer.id,
    leadId ? null : (session?.user.id ?? null),
    leadId,
    generateCouponCode(),
    customerName,
    customerPhone,
    offer.valid_until,
  ]

  for (let attempt = 0; attempt < 5; attempt++) {
    const insertParams = makeInsertParams()
    try {
      const { rows: insertedRows } = await pool.query(insertSql, insertParams)
      return NextResponse.json({ coupon: insertedRows[0], alreadyClaimed: false }, { status: 201 })
    } catch (err: unknown) {
      const pgErr = err as { code?: string; message?: string; constraint?: string }
      console.error('[coupons/claim] Insert failed:', pgErr?.code, pgErr?.constraint, pgErr?.message)

      const isOnePerOfferConstraint =
        pgErr?.constraint === 'coupons_one_per_customer_per_offer' ||
        pgErr?.message?.includes('coupons_one_per_customer_per_offer')

      if (isOnePerOfferConstraint) {
        return NextResponse.json(
          { error: 'You cannot claim more than one offer' },
          { status: 409 }
        )
      }

      if (pgErr?.code === '23505') {
        if (pgErr?.constraint === 'coupons_code_key' && attempt < 4) {
          continue
        }
        const { rows: raceRows } = await pool.query(
          `SELECT * FROM public.coupons WHERE offer_id = $1 AND customer_phone = $2`,
          [offerId, customerPhone]
        )
        if (raceRows[0]) {
          return NextResponse.json({ coupon: raceRows[0], alreadyClaimed: true })
        }
      }

      // Self-heal if live DB is missing the guest-claim schema migration from neon/schema.sql
      if (pgErr?.code === '23502' || pgErr?.code === '42703') {
        try {
          await pool.query(`
            ALTER TABLE public.coupons ALTER COLUMN user_id DROP NOT NULL;
            ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS lead_id uuid REFERENCES public.customer_leads(id) ON DELETE SET NULL;
          `)
          const { rows: retryRows } = await pool.query(insertSql, makeInsertParams())
          return NextResponse.json({ coupon: retryRows[0], alreadyClaimed: false }, { status: 201 })
        } catch (retryErr: unknown) {
          const retryPgErr = retryErr as { code?: string; message?: string }
          console.error('[coupons/claim] Retry failed:', retryPgErr?.code, retryPgErr?.message)
        }
      }

      return NextResponse.json(
        { error: pgErr?.message || 'Failed to issue coupon. Please try again.' },
        { status: 500 }
      )
    }
  }

  return NextResponse.json(
    { error: 'Failed to issue coupon. Please try again.' },
    { status: 500 }
  )
}
