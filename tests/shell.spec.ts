import { expect, test } from '@playwright/test'

test('the browser renders the German shell without private configuration', async ({ page }) => {
  const response = await page.goto('/')
  expect(response?.ok()).toBe(true)
  expect(await response!.text()).not.toContain('Eingang')
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
  await expect(page.getByRole('heading', { name: 'ProductivityPad' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Eingang', exact: true })).toBeVisible()
  expect(await page.content()).not.toMatch(/postgres(ql)?:\/\/|synthetic-private/)
})
