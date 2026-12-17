import { randomBytes } from 'node:crypto'
import { Client } from 'pg'
import { enrollmentHash } from './enrollment.ts'
import { isReady } from './schema.ts'

async function provisionOwner() {
  const connectionString = process.env.MIGRATION_DATABASE_URL
  if (!connectionString) throw new Error('Missing migration URL')

  const db = new Client({ connectionString, connectionTimeoutMillis: 5000 })
  try {
    await db.connect()
    if (!await isReady(db)) throw new Error('Database unavailable')
    const code = randomBytes(32).toString('base64url')
    await db.query('BEGIN')
    // Take a fresh snapshot after any pending registration has committed or rolled back.
    await db.query("SET LOCAL lock_timeout = '5s'")
    await db.query('LOCK TABLE public.passkey IN SHARE MODE')
    const { rowCount } = await db.query(`
      INSERT INTO public."user" (id, name, email, enrollment_hash, enrollment_expires_at)
      VALUES ('owner', 'Owner', 'owner@example.invalid', $1, clock_timestamp() + interval '10 minutes')
      ON CONFLICT (id) DO UPDATE SET
        enrollment_hash = EXCLUDED.enrollment_hash,
        enrollment_expires_at = EXCLUDED.enrollment_expires_at
      WHERE "user".enrollment_expires_at <= now() AND NOT EXISTS (SELECT FROM public.passkey)
    `, [enrollmentHash(code)])
    if (!rowCount) throw new Error('Already provisioned')
    await db.query('COMMIT')
    process.stdout.write(code + '\n')
  } finally {
    await db.end()
  }
}

provisionOwner().catch(() => {
  console.error('Cannot provision Owner. Check readiness, existing enrollment or an active setup code.')
  process.exitCode = 1
})
