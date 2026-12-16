import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  projects: [
    { name: 'readiness', testMatch: '**/readiness.spec.ts' },
    { name: 'browser', testIgnore: '**/readiness.spec.ts', dependencies: ['readiness'] },
  ],
  use: {
    baseURL: process.env.TEST_ORIGIN,
    ignoreHTTPSErrors: true,
    locale: 'de-DE',
  },
})
