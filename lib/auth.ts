import { auth } from './auth/server'
import { getPool } from './db'

export type UserRole = 'customer' | 'staff' | 'admin'

export interface UserProfile {
  id: string
  email: string
  full_name: string | null
  phone: string | null
  role: UserRole
}

export async function getCurrentUserWithRole(): Promise<{
  user: { id: string; email?: string; name?: string | null }
  profile: UserProfile
} | null> {
  if (!process.env.NEON_AUTH_BASE_URL || !process.env.NEON_AUTH_COOKIE_SECRET) {
    return null
  }

  const { data: session, error } = await auth.getSession()
  if (error || !session?.user) {
    return null
  }

  const user = session.user
  const pool = getPool()

  const { rows } = await pool.query<UserProfile>(
    `INSERT INTO public.profiles (id, email, full_name, role)
     VALUES ($1, $2, $3, 'customer')
     ON CONFLICT (id) DO UPDATE
       SET email = EXCLUDED.email,
           full_name = COALESCE(NULLIF(public.profiles.full_name, ''), EXCLUDED.full_name)
     RETURNING id, email, full_name, phone, role`,
    [user.id, user.email ?? '', user.name ?? null]
  )

  const profile: UserProfile = rows[0] ?? {
    id: user.id,
    email: user.email ?? '',
    full_name: user.name ?? null,
    phone: null,
    role: 'customer',
  }

  return {
    user: { id: user.id, email: user.email, name: user.name },
    profile,
  }
}

export function formatDiscount(type: 'percentage' | 'fixed', value: number): string {
  if (type === 'percentage') {
    return `${Number(value)}% Off`
  }
  return `₹${Number(value).toLocaleString('en-IN')} Off`
}
