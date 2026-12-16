import type { Client, Pool } from 'pg'

export const schemaVersion = 1

export async function isReady(db: Client | Pool) {
  const { rows } = await db.query<{ version: number, maintenance: boolean }>(
    'SELECT version, maintenance FROM public.schema_state LIMIT 2',
  )
  return rows.length === 1 && rows[0]?.version === schemaVersion && rows[0].maintenance === false
}
