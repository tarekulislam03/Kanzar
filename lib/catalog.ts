import { getPool } from './db'
import {
  getJewelleryItems as getSanityOrFallbackItems,
  getJewelleryItemById as getSanityOrFallbackItemById,
  type JewelleryItem,
} from './sanity'

export async function getJewelleryItems(categoryFilter?: string): Promise<JewelleryItem[]> {
  if (process.env.DATABASE_URL) {
    try {
      const pool = getPool()
      const hasCategory = categoryFilter && categoryFilter !== 'all'
      const { rows } = hasCategory
        ? await pool.query(
            `SELECT id, name, category, material, images, short_description, price_display, karat
             FROM public.catalog_items
             WHERE is_active = true AND category = $1
             ORDER BY created_at DESC`,
            [categoryFilter]
          )
        : await pool.query(
            `SELECT id, name, category, material, images, short_description, price_display, karat
             FROM public.catalog_items
             WHERE is_active = true
             ORDER BY created_at DESC`
          )
      if (rows.length > 0) {
        return rows.map((r) => ({
          _id: r.id,
          name: r.name,
          category: r.category,
          material: r.material,
          images: r.images && r.images.length > 0 ? r.images : ['/images/catalog-1.png'],
          shortDescription: r.short_description,
          priceDisplay: r.price_display || undefined,
          karat: r.karat || undefined,
        }))
      }
    } catch (err) {
      console.warn('Neon Postgres catalog fetch failed, falling back:', err)
    }
  }

  return getSanityOrFallbackItems(categoryFilter)
}

export async function getJewelleryItemById(id: string): Promise<JewelleryItem | null> {
  if (process.env.DATABASE_URL) {
    try {
      const pool = getPool()
      const { rows } = await pool.query(
        `SELECT id, name, category, material, images, short_description, price_display, karat
         FROM public.catalog_items
         WHERE id::text = $1`,
        [id]
      )
      if (rows[0]) {
        const r = rows[0]
        return {
          _id: r.id,
          name: r.name,
          category: r.category,
          material: r.material,
          images: r.images && r.images.length > 0 ? r.images : ['/images/catalog-1.png'],
          shortDescription: r.short_description,
          priceDisplay: r.price_display || undefined,
          karat: r.karat || undefined,
        }
      }
    } catch (err) {
      console.warn('Neon Postgres catalog item fetch failed, falling back:', err)
    }
  }

  return getSanityOrFallbackItemById(id)
}
