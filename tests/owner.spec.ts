import { expect, test } from '@playwright/test'
import { changeCodeDuringPasskeyInsert, compose, runFixtureSqlAsAdmin } from './fixture.ts'

function provisionOwner() {
  return compose('run', '--rm', '-T', 'migrate', 'node', 'database/provision-owner.ts')
}

test('only the privately provisioned Owner can enroll and open the Inbox', async ({ page, context, baseURL }) => {
  const expiredCode = provisionOwner()
  expect(provisionOwner).toThrow()
  const registration = '/api/auth/passkey/generate-register-options'
  runFixtureSqlAsAdmin(`UPDATE public."user" SET enrollment_expires_at = now() - interval '1 second'`)
  const expired = await page.request.get(registration, { headers: { 'x-enrollment-code': expiredCode } })
  expect(expired.status()).toBe(403)
  const initialCode = provisionOwner()
  expect((await page.request.get(registration)).status()).toBe(403)
  const signup = await page.request.post('/api/auth/sign-up/email', {
    headers: { origin: baseURL! },
    data: { name: 'Other', email: 'other@example.invalid', password: 'synthetic-only' },
  })
  expect(signup.status()).toBe(404)

  const blocked: string[] = []
  page.on('console', message => message.text().includes('Content Security Policy') && blocked.push(message.text()))
  const client = await context.newCDPSession(page)
  await client.send('WebAuthn.enable')
  const { authenticatorId } = await client.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2', transport: 'internal', hasResidentKey: true,
      hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true,
    },
  })
  await page.clock.install()
  await page.goto('/')
  await page.getByRole('button', { name: 'Erste Einrichtung' }).click()
  const verify = '**/api/auth/passkey/verify-registration'
  async function expectRejectedEnrollment(code: string, change: 'expire' | 'replace') {
    await page.getByLabel('Einrichtungscode').fill(code)
    await changeCodeDuringPasskeyInsert(change, async () => {
      const registration = page.waitForResponse(verify)
      await page.getByRole('button', { name: 'Passkey erstellen' }).click()
      expect((await registration).status()).toBe(403)
    })
    await expect(page.getByRole('alert')).toContainText('Einrichtung fehlgeschlagen')
    expect(runFixtureSqlAsAdmin('SELECT count(*) FROM public.passkey')).toBe('0')
    expect(runFixtureSqlAsAdmin('SELECT count(*) FROM public.session')).toBe('0')
    await client.send('WebAuthn.clearCredentials', { authenticatorId })
  }

  await test.step('a replaced code cannot register a passkey even without requesting a session', async () => {
    await page.route(verify, route => route.continue({
      postData: JSON.stringify({ ...route.request().postDataJSON(), createSession: false }),
    }), { times: 1 })
    await expectRejectedEnrollment(initialCode, 'replace')
  })

  await test.step('a code expiring during registration leaves no passkey or session', async () => {
    await expectRejectedEnrollment('replacement', 'expire')
  })

  const code = provisionOwner()
  await page.getByLabel('Einrichtungscode').fill(code)
  await page.getByRole('button', { name: 'Passkey erstellen' }).click()
  const inbox = page.getByRole('heading', { name: 'Eingang', exact: true })
  await expect(inbox).toBeVisible()
  await page.reload()
  await expect(inbox).toBeVisible()
  expect((await (await page.request.get('/api/owner')).json()).id).toBe('owner')
  const foreign = await page.request.post('/api/auth/sign-out', {
    headers: { origin: 'https://other.example.invalid' }, data: {},
  })
  expect(foreign.status()).toBe(403)
  expect(provisionOwner).toThrow()
  const replay = await page.request.get(registration, { headers: { 'x-enrollment-code': code } })
  expect(replay.status()).toBe(403)

  await test.step('sign-out stays retryable when PostgreSQL cannot revoke the session', async () => {
    runFixtureSqlAsAdmin('REVOKE DELETE ON public.session FROM pad')
    try {
      await page.getByRole('button', { name: 'Abmelden' }).click()
      await expect(page.getByRole('alert')).toContainText('Abmeldung fehlgeschlagen')
      expect((await page.request.get('/api/owner')).status()).toBe(200)
    } finally {
      runFixtureSqlAsAdmin('GRANT DELETE ON public.session TO pad')
    }
  })

  await test.step('sign-out revokes the existing session and sign-in needs the passkey', async () => {
    const otherTab = await context.newPage()
    await otherTab.goto('/')
    await expect(otherTab.getByRole('heading', { name: 'Eingang', exact: true })).toBeVisible()
    const cookies = await context.cookies()
    const signIn = page.getByRole('button', { name: 'Mit Passkey anmelden' })
    await expect(page.getByRole('button', { name: 'Abmelden' })).toBeVisible()
    await page.getByRole('button', { name: 'Abmelden' }).click()
    await expect(signIn).toBeVisible()
    await expect(inbox).toHaveCount(0)
    await expect(otherTab.getByRole('button', { name: 'Mit Passkey anmelden' })).toBeVisible()
    await otherTab.close()
    await context.addCookies(cookies)
    expect((await page.request.get('/api/owner')).status()).toBe(401)
    await page.reload()
    await signIn.click()
    await expect(inbox).toBeVisible()
  })

  await test.step('an empty sign-out POST revokes the session without a Content-Type', async () => {
    const cookies = await context.cookies()
    const status = await page.evaluate(async () => {
      const response = await fetch('/api/auth/sign-out', { method: 'POST' })
      return response.status
    })
    expect(status).toBe(200)
    await context.addCookies(cookies)
    expect((await page.request.get('/api/owner')).status()).toBe(401)
    await page.reload()
    await page.getByRole('button', { name: 'Mit Passkey anmelden' }).click()
    await expect(inbox).toBeVisible()
  })

  await test.step('a secure server session rolls forward 90 days and fails after expiry', async () => {
    const session = (await context.cookies()).find(cookie => cookie.name.endsWith('.session_token'))
    expect(session?.secure).toBe(true)
    expect(session?.httpOnly).toBe(true)
    expect(Math.abs(session!.expires - Date.now() / 1000 - 90 * 86400)).toBeLessThan(30)

    // Age just the synthetic session. Observe renewal through the public HTTP boundary.
    runFixtureSqlAsAdmin(`UPDATE public.session SET "expiresAt" = now() + interval '1 minute'`)
    const renewed = await page.request.get('/api/owner')
    expect(renewed.status()).toBe(200)
    expect(renewed.headers()['set-cookie']?.includes('Max-Age=7776000')).toBe(true)
    expect(renewed.headers()['cache-control']).toContain('no-store')
    const { expiresAt } = await renewed.json()
    expect(Math.abs(Date.parse(expiresAt) - Date.now() - 90 * 86400000)).toBeLessThan(30000)

    runFixtureSqlAsAdmin(`UPDATE public.session SET "expiresAt" = now() - interval '1 second'`)
    expect((await page.request.get('/api/owner')).status()).toBe(401)
    await page.clock.fastForward(91 * 86400000)
    await expect(inbox).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Mit Passkey anmelden' })).toBeVisible()
    await expect(inbox).toHaveCount(0)
  })
  expect(blocked).toEqual([])
})
