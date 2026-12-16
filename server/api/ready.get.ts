import { Pool } from 'pg'
import { isReady } from '../../database/schema'

const connectionString = process.env.DATABASE_URL
const pool = connectionString && new Pool({
  connectionString,
  max: 2,
  connectionTimeoutMillis: 1500,
  statement_timeout: 1500,
  query_timeout: 2000,
})

// Idle sockets can close during database restarts. Never log connection details.
pool && pool.on('error', () => console.error('{"event":"database_disconnected"}'))

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (pool && await isReady(pool).catch(() => false)) {
    return { status: 'ready' }
  }
  setResponseStatus(event, 503)
  return { status: 'unavailable' }
})
