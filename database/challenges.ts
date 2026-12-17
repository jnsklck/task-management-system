import type { Pool } from 'pg'

export async function deleteExpiredChallenges(db: Pool) {
  // A later challenge can collect rows still in use or beyond this batch.
  await db.query(`
    DELETE FROM public.verification WHERE id IN (
      SELECT id FROM public.verification
      WHERE "expiresAt" < now()
      LIMIT 100 FOR UPDATE SKIP LOCKED
    )
  `)
}
