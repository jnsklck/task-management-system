import type { Client, Pool } from 'pg'

export const schemaVersion = 2

export async function isReady(db: Client | Pool, version = schemaVersion) {
  const { rows } = await db.query<{ version: number, maintenance: boolean }>(
    'SELECT version, maintenance FROM public.schema_state LIMIT 2',
  )
  return rows.length === 1 && rows[0]?.version === version && rows[0].maintenance === false
}
