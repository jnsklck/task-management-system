import type { H3Event } from 'h3'
import { deleteExpiredChallenges } from '../../../database/challenges'
import { canEnrollOwner } from '../../../database/enrollment'

const maxBodyBytes = 64 * 1024

const enrollment = new Set([
  'GET /api/auth/passkey/generate-register-options',
  'POST /api/auth/passkey/verify-registration',
])

const allowed = new Set([
  ...enrollment,
  'GET /api/auth/passkey/generate-authenticate-options',
  'POST /api/auth/passkey/verify-authentication',
  'POST /api/auth/sign-out',
])

async function readLimitedBody(event: H3Event) {
  const chunks: Buffer[] = []
  let size = 0
  // Leave the socket open on an early exit so that the client still receives the 413.
  for await (const chunk of event.node.req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > maxBodyBytes) {
      // Closing afterwards stops the rest of the upload.
      setResponseHeader(event, 'Connection', 'close')
      throw createError({ statusCode: 413 })
    }
    chunks.push(chunk)
  }
  // A string body would make Request infer text/plain, even for an empty sign-out.
  return size === 0 ? undefined : Buffer.concat(chunks, size)
}

export default defineEventHandler(async (event) => {
  const endpoint = event.method + ' ' + getRequestURL(event).pathname
  if (!allowed.has(endpoint)) throw createError({ statusCode: 404 })

  const auth = await ownerAuth()
  if (!pool) throw createError({ statusCode: 503 })
  const origin = useRuntimeConfig(event).origin
  if (getRequestHost(event) !== new URL(origin).host) throw createError({ statusCode: 403 })

  if (enrollment.has(endpoint)) {
    // Check both legs, including verification of a previously issued challenge.
    const code = getRequestHeader(event, 'x-enrollment-code')
    if (!code || !await canEnrollOwner(pool, code)) throw createError({ statusCode: 403 })
  }

  const result = await auth.handler(new Request(getRequestURL(event), {
    method: event.method,
    headers: event.headers,
    body: event.method === 'POST' ? await readLimitedBody(event) : undefined,
  }))
  if (!result.ok) return result
  if (event.method === 'GET') {
    // Abandoned challenges need cleanup, but a failure must not discard the new challenge.
    event.waitUntil(deleteExpiredChallenges(pool).catch(() => {
      console.error('{"event":"challenge_cleanup_failed"}')
    }))
    return result
  }

  // Better Auth clears cookies even if deleting the session failed. Keep the cookie for a retry.
  if (endpoint === 'POST /api/auth/sign-out') {
    const remaining = await auth.api.getSession({
      headers: event.headers,
      query: { disableRefresh: true },
    }).catch(() => { throw createError({ statusCode: 503 }) })
    if (remaining) throw createError({ statusCode: 503 })
  }

  // Keep the session token out of JavaScript, even on successful verification.
  for (const cookie of result.headers.getSetCookie()) appendResponseHeader(event, 'Set-Cookie', cookie)
  return { success: true }
})
