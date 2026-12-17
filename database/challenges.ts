import type { Pool } from 'pg'

export async function deleteExpiredChallenges(db: Pool) {
  // Select the batch once so this DELETE cannot revisit a skipped lock.
  await db.query(`
    WITH expired AS MATERIALIZED (
      SELECT id FROM public.verification
      WHERE "expiresAt" < now()
      LIMIT 100 FOR UPDATE SKIP LOCKED
    )
    DELETE FROM public.verification AS challenge
    USING expired WHERE challenge.id = expired.id
  `)
}
