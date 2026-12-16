import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: 'https://127.0.0.1:43139',
    ignoreHTTPSErrors: true,
    locale: 'de-DE',
  },
})
