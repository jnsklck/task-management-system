import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: process.env.TEST_ORIGIN,
    ignoreHTTPSErrors: true,
    locale: 'de-DE',
  },
})
