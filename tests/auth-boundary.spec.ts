import { request as httpsRequest } from 'node:https'
import { expect, test } from '@playwright/test'
import { runFixtureSqlAsAdmin, withLockedChallenge } from './fixture.ts'

const challenge = '/api/auth/passkey/generate-authenticate-options'

test('an encoded API path needs a session like its plain spelling', async ({ request }) => {
  for (const path of ['/api/unknown', '/%61pi/unknown', '/a%70i/unknown']) {
    expect((await request.get(path)).status(), path).toBe(401)
  }
})

test('only the app itself can send writes to the API', async ({ request, baseURL }) => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const send = (headers: Record<string, string>) => request.fetch('/api/unknown', { method, headers })
    expect((await send({})).status(), method).toBe(403)
    expect((await send({ origin: 'https://other.example.invalid' })).status(), method).toBe(403)
    // The right origin gets as far as the session check.
    expect((await send({ origin: baseURL! })).status(), method).toBe(401)
  }
})

test('issuing a challenge deletes expired ones', async ({ request }) => {
  const abandoned = (await (await request.get(challenge)).json()).challenge
  const stored = `FROM public.verification WHERE value LIKE '%${abandoned}%'`
  expect(runFixtureSqlAsAdmin(`SELECT count(*) ${stored}`)).toBe('1')

  // Age only this challenge. Other specs sign in at the same time.
  runFixtureSqlAsAdmin(`UPDATE public.verification SET "expiresAt" = now() - interval '1 second'
    WHERE value LIKE '%${abandoned}%'`)
  expect((await request.get(challenge)).status()).toBe(200)
  await expect.poll(() => runFixtureSqlAsAdmin(`SELECT count(*) ${stored}`)).toBe('0')
})

test('a locked expired challenge does not block sign-in and is cleaned up later', async ({ request }) => {
  const expired = () => runFixtureSqlAsAdmin(`
    SELECT count(*) FROM public.verification WHERE id = 'locked' AND "expiresAt" < now()
  `)
  await withLockedChallenge(async () => {
    await expect.poll(expired).toBe('1')
    runFixtureSqlAsAdmin(`
      INSERT INTO public.verification (id, identifier, value, "expiresAt")
      VALUES ('unlocked', 'unlocked', 'unlocked', now() - interval '1 minute')
    `)
    const response = await request.get(challenge)
    expect(response.status()).toBe(200)
    expect((await response.json()).challenge).toBeTruthy()
    await expect.poll(() => runFixtureSqlAsAdmin(
      "SELECT count(*) FROM public.verification WHERE id = 'unlocked'",
    )).toBe('0')
  })
  expect((await request.get(challenge)).status()).toBe(200)
  await expect.poll(expired).toBe('0')
})

test('one client cannot evade its sign-in limit or use up that of the Owner', async ({ request }) => {
  const statuses = []
  for (let i = 0; i <= 100; i++) {
    const response = await request.get(challenge, {
      headers: { 'x-real-ip': '203.0.113.1', 'x-forwarded-for': `198.51.100.${i}` },
    })
    statuses.push(response.status())
  }
  expect(statuses.slice(0, 100).every(status => status === 200)).toBe(true)
  expect(statuses[100]).toBe(429)

  const owner = await request.get(challenge, { headers: { 'x-real-ip': '203.0.113.2' } })
  expect(owner.status()).toBe(200)
})

test('an oversized sign-in body is rejected before it has finished uploading', async ({ baseURL }) => {
  const status = await new Promise((resolve, reject) => {
    // Without a Content-Length the server only learns the size by reading.
    const upload = httpsRequest(new URL('/api/auth/passkey/verify-authentication', baseURL), {
      method: 'POST',
      headers: { origin: baseURL, 'content-type': 'application/json' },
      rejectUnauthorized: false,
      timeout: 5000,
    }, (response) => {
      resolve(response.statusCode)
      upload.destroy()
    })
    upload.on('timeout', () => upload.destroy(new Error('The server kept reading')))
    upload.on('error', reject)
    upload.write('{"response":{"id":"' + 'x'.repeat(64 * 1024))
  })
  expect(status).toBe(413)
})
