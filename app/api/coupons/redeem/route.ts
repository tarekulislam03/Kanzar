import { NextResponse } from 'next/server'
import { getCurrentUserWithRole } from '@/lib/auth'
import { getPool } from '@/lib/db'

export async function POST(request: Request) {
  const session = await getCurrentUserWithRole()
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  if (session.profile.role !== 'staff' && session.profile.role !== 'admin') {
    return NextResponse.json(
      { error: 'Forbidden: staff or admin access required.' },
      { status: 403 }
    )
  }

  let body: { code?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const code = body.code?.trim()
  if (!code) {
    return NextResponse.json(
      { result: 'invalid', message: 'Please enter or scan a coupon code.' },
      { status: 400 }
    )
  }

  const pool = getPool()
  const { rows } = await pool.query<{ redeem_coupon: unknown }>(
    `SELECT public.redeem_coupon($1, $2) AS redeem_coupon`,
    [code, session.user.id]
  )

  return NextResponse.json(rows[0]?.redeem_coupon ?? { result: 'error', message: 'Redemption failed.' })
}
