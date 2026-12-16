import { Pool } from 'pg'

const connectionString = process.env.DATABASE_URL
export const pool = connectionString && new Pool({
  connectionString,
  max: 2,
  connectionTimeoutMillis: 1500,
  statement_timeout: 1500,
  query_timeout: 2000,
})

// Idle sockets can close during database restarts. Never log connection details.
pool && pool.on('error', () => console.error('{"event":"database_disconnected"}'))
