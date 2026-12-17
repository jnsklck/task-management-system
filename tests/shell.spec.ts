import { expect, test } from '@playwright/test'

test('signed-out visitors see only German sign-in and cannot access the Owner API', async ({ page }) => {
  const response = await page.goto('/')
  expect(response?.ok()).toBe(true)
  expect(await response!.text()).not.toContain('Eingang')
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
  await expect(page.getByRole('heading', { name: 'ProductivityPad' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mit Passkey anmelden' })).toBeVisible()
  await expect(page.getByText('Eingang', { exact: true })).toHaveCount(0)
  expect((await page.request.get('/api/owner')).status()).toBe(401)
  expect(await page.content()).not.toMatch(/postgres(ql)?:\/\/|synthetic-private/)
})

test('the browser enforces HTTPS and refuses framing and injected scripts', async ({ page, request }) => {
  const blocked: string[] = []
  page.on('console', message => message.text().includes('Content Security Policy') && blocked.push(message.text()))

  const response = await page.goto('/')
  await expect(page.getByRole('button', { name: 'Mit Passkey anmelden' })).toBeVisible()
  expect(blocked).toEqual([])
  expect(response!.headers()['content-security-policy']).toContain("frame-ancestors 'none'")
  for (const answer of [response!, await request.get('/api/ready')]) {
    expect(answer.headers()).toMatchObject({
      'strict-transport-security': 'max-age=31536000',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'same-origin',
    })
  }

  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', `<img src="data:," onerror="document.title = 'injected'">`)
  })
  await expect.poll(() => blocked.length).toBe(1)
  await expect(page).toHaveTitle('ProductivityPad')
})
