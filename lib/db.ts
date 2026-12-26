import { Pool } from 'pg'

const globalForPg = globalThis as unknown as {
  __kanzarPgPool?: Pool
}

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error('Missing DATABASE_URL environment variable')
  }

  if (!globalForPg.__kanzarPgPool) {
    globalForPg.__kanzarPgPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
    })
  }

  return globalForPg.__kanzarPgPool
}
