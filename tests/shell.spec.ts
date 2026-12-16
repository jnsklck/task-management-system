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
