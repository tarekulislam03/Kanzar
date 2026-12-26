import { NextResponse } from 'next/server'
import { getCurrentUserWithRole } from '@/lib/auth'
import { getPool } from '@/lib/db'

async function requireAdmin() {
  const session = await getCurrentUserWithRole()
  if (!session) {
    return { error: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }) }
  }
  if (session.profile.role !== 'admin') {
    return {
      error: NextResponse.json({ error: 'Forbidden: admin access required.' }, { status: 403 }),
    }
  }
  return { session }
}

export async function GET() {
  const auth = await requireAdmin()
  if (auth.error) return auth.error

  const pool = getPool()
  const { rows: offers } = await pool.query(
    `SELECT * FROM public.offers ORDER BY created_at DESC`
  )
  return NextResponse.json({ offers })
}

export async function POST(request: Request) {
  const auth = await requireAdmin()
  if (auth.error) return auth.error

  let body: {
    title?: string
    description?: string
    discountType?: 'percentage' | 'fixed'
    discountValue?: number
    validFrom?: string
    validUntil?: string
    isActive?: boolean
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const title = body.title?.trim()
  const discountType = body.discountType
  const discountValue = Number(body.discountValue)
  const validFrom = body.validFrom ? new Date(body.validFrom) : new Date()
  const validUntil = body.validUntil ? new Date(body.validUntil) : null

  if (!title || (discountType !== 'percentage' && discountType !== 'fixed') || !validUntil) {
    return NextResponse.json({ error: 'Missing required offer fields.' }, { status: 400 })
  }

  if (Number.isNaN(discountValue) || discountValue <= 0) {
    return NextResponse.json({ error: 'Discount value must be greater than 0.' }, { status: 400 })
  }

  if (discountType === 'percentage' && discountValue > 100) {
    return NextResponse.json({ error: 'Percentage discount cannot exceed 100%.' }, { status: 400 })
  }

  if (Number.isNaN(validFrom.getTime()) || Number.isNaN(validUntil.getTime()) || validUntil <= validFrom) {
    return NextResponse.json(
      { error: 'Valid-until date must be after valid-from date.' },
      { status: 400 }
    )
  }

  const pool = getPool()
  const { rows } = await pool.query(
    `INSERT INTO public.offers (title, description, discount_type, discount_value, valid_from, valid_until, is_active, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      title,
      body.description?.trim() || null,
      discountType,
      discountValue,
      validFrom.toISOString(),
      validUntil.toISOString(),
      body.isActive ?? true,
      auth.session!.user.id,
    ]
  )

  return NextResponse.json({ offer: rows[0] }, { status: 201 })
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin()
  if (auth.error) return auth.error

  let body: {
    id?: string
    title?: string
    description?: string
    discountType?: 'percentage' | 'fixed'
    discountValue?: number
    validFrom?: string
    validUntil?: string
    isActive?: boolean
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  if (!body.id) {
    return NextResponse.json({ error: 'Offer ID is required.' }, { status: 400 })
  }

  const setClauses: string[] = ['updated_at = now()']
  const values: unknown[] = []
  let idx = 1

  if (body.title !== undefined) {
    setClauses.push(`title = $${idx++}`)
    values.push(body.title.trim())
  }
  if (body.description !== undefined) {
    setClauses.push(`description = $${idx++}`)
    values.push(body.description.trim() || null)
  }
  if (body.discountType !== undefined) {
    if (body.discountType !== 'percentage' && body.discountType !== 'fixed') {
      return NextResponse.json({ error: 'Invalid discount type.' }, { status: 400 })
    }
    setClauses.push(`discount_type = $${idx++}`)
    values.push(body.discountType)
  }
  if (body.discountValue !== undefined) {
    const val = Number(body.discountValue)
    if (Number.isNaN(val) || val <= 0) {
      return NextResponse.json({ error: 'Discount value must be greater than 0.' }, { status: 400 })
    }
    if (body.discountType === 'percentage' && val > 100) {
      return NextResponse.json({ error: 'Percentage discount cannot exceed 100%.' }, { status: 400 })
    }
    setClauses.push(`discount_value = $${idx++}`)
    values.push(val)
  }
  if (body.validFrom !== undefined) {
    setClauses.push(`valid_from = $${idx++}`)
    values.push(new Date(body.validFrom).toISOString())
  }
  if (body.validUntil !== undefined) {
    setClauses.push(`valid_until = $${idx++}`)
    values.push(new Date(body.validUntil).toISOString())
  }
  if (body.isActive !== undefined) {
    setClauses.push(`is_active = $${idx++}`)
    values.push(body.isActive)
  }

  values.push(body.id)
  const pool = getPool()
  const { rows } = await pool.query(
    `UPDATE public.offers SET ${setClauses.join(', ')} WHERE id = $${idx} RETURNING *`,
    values
  )

  if (!rows[0]) {
    return NextResponse.json({ error: 'Offer not found.' }, { status: 404 })
  }

  return NextResponse.json({ offer: rows[0] })
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin()
  if (auth.error) return auth.error

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')?.trim()
  if (!id) {
    return NextResponse.json({ error: 'Offer ID is required.' }, { status: 400 })
  }

  const pool = getPool()
  const { rowCount } = await pool.query(`DELETE FROM public.offers WHERE id = $1`, [id])
  if (!rowCount) {
    return NextResponse.json({ error: 'Offer not found.' }, { status: 404 })
  }

  return NextResponse.json({ ok: true })
}
