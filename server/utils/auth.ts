import { passkey } from '@better-auth/passkey'
import { betterAuth } from 'better-auth'
import { isReady } from '../../database/schema'

function createAuth(origin: string) {
  const secret = process.env.BETTER_AUTH_SECRET
  if (!pool || !secret || secret.length < 32 || !origin.startsWith('https://') || new URL(origin).origin !== origin) {
    throw createError({ statusCode: 503 })
  }
  return betterAuth({
    appName: 'ProductivityPad',
    baseURL: origin,
    secret,
    database: ownerDatabase(pool),
    session: { expiresIn: 90 * 86400, updateAge: 0 },
    logger: { disabled: true },
    emailAndPassword: { enabled: false, disableSignUp: true },
    advanced: {
      useSecureCookies: true,
      // Sign-in limits count per address. The proxy must replace any value the client sends.
      ipAddress: { ipAddressHeaders: ['x-real-ip'] },
    },
    plugins: [passkey({
      origin,
      rpID: new URL(origin).hostname,
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      registration: {
        requireSession: false,
        resolveUser: () => ({ id: 'owner', name: 'Owner' }),
      },
    })],
  })
}

let auth: ReturnType<typeof createAuth>

export async function ownerAuth() {
  if (!pool || !await isReady(pool).catch(() => false)) throw createError({ statusCode: 503 })
  return auth ??= createAuth(useRuntimeConfig().origin)
}
