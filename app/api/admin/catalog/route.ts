import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getCurrentUserWithRole } from '@/lib/auth'
import { getPool } from '@/lib/db'

const VALID_CATEGORIES = new Set(['necklace', 'bangles', 'earrings', 'rings', 'bridal sets'])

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
  const { rows: items } = await pool.query(
    `SELECT * FROM public.catalog_items ORDER BY created_at DESC`
  )
  return NextResponse.json({ items })
}

export async function POST(request: Request) {
  const auth = await requireAdmin()
  if (auth.error) return auth.error

  let body: {
    name?: string
    category?: string
    material?: string
    images?: string[]
    shortDescription?: string
    priceDisplay?: string
    karat?: string
    isActive?: boolean
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  const name = body.name?.trim()
  const category = body.category?.trim()
  const material = body.material?.trim()
  const shortDescription = body.shortDescription?.trim()
  const images = (body.images ?? []).map((u) => u.trim()).filter(Boolean)

  if (!name || !category || !VALID_CATEGORIES.has(category) || !material || !shortDescription) {
    return NextResponse.json(
      { error: 'Please provide name, valid category, material, and description.' },
      { status: 400 }
    )
  }

  const finalImages = images.length > 0 ? images : ['/images/catalog-1.png']
  const pool = getPool()
  const { rows } = await pool.query(
    `INSERT INTO public.catalog_items (name, category, material, images, short_description, price_display, karat, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      name,
      category,
      material,
      finalImages,
      shortDescription,
      body.priceDisplay?.trim() || 'Price On Request',
      body.karat?.trim() || '22K Gold',
      body.isActive ?? true,
    ]
  )

  revalidatePath('/')
  revalidatePath('/catalog')
  return NextResponse.json({ item: rows[0] }, { status: 201 })
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin()
  if (auth.error) return auth.error

  let body: {
    id?: string
    name?: string
    category?: string
    material?: string
    images?: string[]
    shortDescription?: string
    priceDisplay?: string
    karat?: string
    isActive?: boolean
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }

  if (!body.id) {
    return NextResponse.json({ error: 'Catalog item ID is required.' }, { status: 400 })
  }

  const setClauses: string[] = ['updated_at = now()']
  const values: unknown[] = []
  let idx = 1

  if (body.name !== undefined) {
    setClauses.push(`name = $${idx++}`)
    values.push(body.name.trim())
  }
  if (body.category !== undefined) {
    if (!VALID_CATEGORIES.has(body.category)) {
      return NextResponse.json({ error: 'Invalid category.' }, { status: 400 })
    }
    setClauses.push(`category = $${idx++}`)
    values.push(body.category)
  }
  if (body.material !== undefined) {
    setClauses.push(`material = $${idx++}`)
    values.push(body.material.trim())
  }
  if (body.images !== undefined) {
    const cleaned = body.images.map((u) => u.trim()).filter(Boolean)
    setClauses.push(`images = $${idx++}`)
    values.push(cleaned.length > 0 ? cleaned : ['/images/catalog-1.png'])
  }
  if (body.shortDescription !== undefined) {
    setClauses.push(`short_description = $${idx++}`)
    values.push(body.shortDescription.trim())
  }
  if (body.priceDisplay !== undefined) {
    setClauses.push(`price_display = $${idx++}`)
    values.push(body.priceDisplay.trim() || 'Price On Request')
  }
  if (body.karat !== undefined) {
    setClauses.push(`karat = $${idx++}`)
    values.push(body.karat.trim() || '22K Gold')
  }
  if (body.isActive !== undefined) {
    setClauses.push(`is_active = $${idx++}`)
    values.push(body.isActive)
  }

  values.push(body.id)
  const pool = getPool()
  const { rows } = await pool.query(
    `UPDATE public.catalog_items SET ${setClauses.join(', ')} WHERE id = $${idx} RETURNING *`,
    values
  )

  if (!rows[0]) {
    return NextResponse.json({ error: 'Catalog item not found.' }, { status: 404 })
  }

  revalidatePath('/')
  revalidatePath('/catalog')
  revalidatePath(`/catalog/${body.id}`)
  return NextResponse.json({ item: rows[0] })
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin()
  if (auth.error) return auth.error

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')?.trim()
  if (!id) {
    return NextResponse.json({ error: 'Catalog item ID is required.' }, { status: 400 })
  }

  const pool = getPool()
  const { rowCount } = await pool.query(`DELETE FROM public.catalog_items WHERE id = $1`, [id])
  if (!rowCount) {
    return NextResponse.json({ error: 'Catalog item not found.' }, { status: 404 })
  }

  revalidatePath('/')
  revalidatePath('/catalog')
  return NextResponse.json({ ok: true })
}
