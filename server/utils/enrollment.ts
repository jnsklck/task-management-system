import { getCurrentAuthEndpointContext } from '@better-auth/core/context'
import { kyselyAdapter } from '@better-auth/kysely-adapter'
import { APIError } from 'better-auth'
import type { DBAdapter, DBAdapterInstance } from 'better-auth/adapters'
import { Kysely, PostgresDialect, sql } from 'kysely'
import type { Pool } from 'pg'
import { enrollmentHash } from '../../database/enrollment'

export function ownerDatabase(pool: Pool): DBAdapterInstance {
  const db = new Kysely({ dialect: new PostgresDialect({ pool }) })
  return (options) => {
    const adapter = kyselyAdapter(db, { type: 'postgres', transaction: true })(options)
    const transaction: DBAdapter['transaction'] = callback => db.transaction().execute(async (tx) => {
      const delegate = kyselyAdapter(tx, { type: 'postgres' })(options)
      let enrolling = false
      const result = await callback({
        ...delegate,
        create(input) {
          if (input.model === 'passkey') enrolling = true
          return delegate.create(input)
        },
      })
      if (enrolling) {
        // The INSERT holds a lock conflicting with provisioning until commit.
        // Check wall time after any lock waits, rolling back the session too.
        const code = getCurrentAuthEndpointContext().headers?.get('x-enrollment-code')
        if (!code) throw new APIError('FORBIDDEN')
        const { rows } = await sql`
          SELECT FROM public."user"
          WHERE enrollment_hash = ${enrollmentHash(code)} AND enrollment_expires_at > clock_timestamp()
        `.execute(tx)
        if (rows.length !== 1) throw new APIError('FORBIDDEN')
      }
      return result
    })
    return {
      ...adapter,
      transaction,
      // Better Auth only opens a registration transaction when creating a session.
      create: input => input.model === 'passkey'
        ? transaction(tx => tx.create(input))
        : adapter.create(input),
    }
  }
}
