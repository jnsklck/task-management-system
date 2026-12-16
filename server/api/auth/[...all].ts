import { createHash } from 'node:crypto'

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

export default defineEventHandler(async (event) => {
  const endpoint = event.method + ' ' + getRequestURL(event).pathname
  if (!allowed.has(endpoint)) throw createError({ statusCode: 404 })

  const auth = await ownerAuth()
  const origin = useRuntimeConfig(event).origin
  if (getRequestHost(event) !== new URL(origin).host ||
      (event.method === 'POST' && getRequestHeader(event, 'origin') !== origin)) {
    throw createError({ statusCode: 403 })
  }

  if (enrollment.has(endpoint)) {
    // Check both legs, including verification of a previously issued challenge.
    const code = getRequestHeader(event, 'x-enrollment-code')
    if (!pool || !code) throw createError({ statusCode: 403 })
    const { rowCount } = await pool.query(`
      SELECT FROM public."user"
      WHERE enrollment_hash = $1 AND enrollment_expires_at > now()
        AND NOT EXISTS (SELECT FROM public.passkey)
    `, [createHash('sha256').update(code).digest()])
    if (!rowCount) throw createError({ statusCode: 403 })
  }

  const result = await auth.handler(toWebRequest(event))
  if (!result.ok || event.method === 'GET') return result

  // Keep the session token out of JavaScript, even on successful verification.
  for (const cookie of result.headers.getSetCookie()) appendResponseHeader(event, 'Set-Cookie', cookie)
  return { success: true }
})
