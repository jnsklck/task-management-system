import { createHash } from 'node:crypto'
import type { Pool } from 'pg'

export function enrollmentHash(code: string) {
  return createHash('sha256').update(code).digest()
}

export async function canEnrollOwner(db: Pool, code: string) {
  const { rowCount } = await db.query(`
    SELECT FROM public."user"
    WHERE enrollment_hash = $1 AND enrollment_expires_at > now()
      AND NOT EXISTS (SELECT FROM public.passkey)
  `, [enrollmentHash(code)])
  return rowCount === 1
}
