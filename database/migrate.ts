import { readFile } from 'node:fs/promises'
import { Client } from 'pg'
import { isReady } from './schema.ts'

async function migrate() {
  const connectionString = process.env.MIGRATION_DATABASE_URL
  if (!connectionString) throw new Error('Missing migration URL')

  const db = new Client({ connectionString, connectionTimeoutMillis: 5000, query_timeout: 10000 })
  try {
    await db.connect()
    await db.query('BEGIN')
    await db.query("SET LOCAL statement_timeout = '8s'")
    await db.query("SELECT pg_advisory_xact_lock(hashtext('productivitypad.migrate'))")

    // A missing marker in a populated schema must not reset its version or maintenance state.
    const { rows } = await db.query<{ relname: string }>(`
      SELECT relname FROM pg_catalog.pg_class
      WHERE relnamespace = 'public'::regnamespace AND relkind <> 'i'
      LIMIT 2
    `)
    if (rows.length === 0) {
      const sql = await readFile(new URL('./001-schema-state.sql', import.meta.url), 'utf8')
      await db.query(sql)
    }
    // Version 1 was only a readiness marker. Never bootstrap over application data.
    const emptyFoundation = rows.length === 0 || (rows.length === 1 && rows[0]?.relname === 'schema_state')
    if (emptyFoundation && await isReady(db, 1)) {
      const sql = await readFile(new URL('./002-owner.sql', import.meta.url), 'utf8')
      await db.query(sql)
    }
    if (!await isReady(db)) throw new Error('Incompatible schema or maintenance')
    await db.query('COMMIT')
  } finally {
    // Disconnecting also rolls back any uncommitted DDL.
    await db.end()
  }
}

migrate().catch(() => {
  console.error('{"event":"migration_failed"}')
  process.exitCode = 1
})
