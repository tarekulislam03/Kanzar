import { NextResponse } from 'next/server'
import { getPool } from '@/lib/db'

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+/, '')
  if (digits.length === 10) return `+91${digits}`
  if (digits.length > 10) return `+${digits}`
  return digits
}

export async function POST(request: Request) {
  let body: {
    fullName?: string
    whatsappNo?: string
    dateOfBirth?: string
    anniversaryDate?: string
    address?: string
    consentOffers?: boolean
    consentPrivacy?: boolean
  }

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const fullName = body.fullName?.trim()
  const rawPhone = body.whatsappNo?.trim()
  const dateOfBirth = body.dateOfBirth?.trim() || null
  const anniversaryDate = body.anniversaryDate?.trim() || null
  const address = body.address?.trim() || null
  const consentOffers = body.consentOffers ?? true
  const consentPrivacy = body.consentPrivacy ?? true

  if (!fullName || !rawPhone) {
    return NextResponse.json(
      { error: 'Please enter your full name and WhatsApp number.' },
      { status: 400 }
    )
  }

  const whatsappNo = normalizePhone(rawPhone)
  if (whatsappNo.replace(/\D/g, '').length < 10) {
    return NextResponse.json(
      { error: 'Please enter a valid 10-digit WhatsApp number.' },
      { status: 400 }
    )
  }

  const pool = getPool()

  const { rows: leadRows } = await pool.query(
    `INSERT INTO public.customer_leads (
       full_name, whatsapp_no, date_of_birth, anniversary_date, address, consent_offers, consent_privacy
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (whatsapp_no) DO UPDATE SET
       full_name = EXCLUDED.full_name,
       date_of_birth = COALESCE(EXCLUDED.date_of_birth, public.customer_leads.date_of_birth),
       anniversary_date = COALESCE(EXCLUDED.anniversary_date, public.customer_leads.anniversary_date),
       address = COALESCE(EXCLUDED.address, public.customer_leads.address),
       consent_offers = EXCLUDED.consent_offers,
       consent_privacy = EXCLUDED.consent_privacy,
       updated_at = now()
     RETURNING id, full_name, whatsapp_no, date_of_birth, anniversary_date, address, consent_offers, consent_privacy, created_at`,
    [fullName, whatsappNo, dateOfBirth, anniversaryDate, address, consentOffers, consentPrivacy]
  )

  const lead = leadRows[0]
  const nowIso = new Date().toISOString()

  const [offersRes, couponsRes] = await Promise.all([
    pool.query(
      `SELECT id, title, description, discount_type, discount_value, valid_from, valid_until, is_active
       FROM public.offers
       WHERE is_active = true AND valid_from <= $1 AND valid_until > $1
       ORDER BY created_at DESC`,
      [nowIso]
    ),
    pool.query(
      `SELECT id, offer_id, code, customer_name, customer_phone, expires_at, status, used_at, created_at
       FROM public.coupons
       WHERE customer_phone = $1
       ORDER BY created_at DESC`,
      [whatsappNo]
    ),
  ])

  return NextResponse.json(
    {
      lead,
      offers: offersRes.rows,
      coupons: couponsRes.rows,
    },
    { status: 201 }
  )
}
