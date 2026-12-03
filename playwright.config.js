import { defineConfig } from '@playwright/test'
import { BASE_URL } from './tests/e2e/support/env.js'

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './test-results',

  // I test E2E condividono dati demo (prenotazioni/check-in): niente
  // parallelismo tra file per evitare interferenze.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),

  timeout: 60_000,
  expect: {
    timeout: 10_000
  },

  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }]
  ],

  use: {
    baseURL: BASE_URL,
    browserName: 'chromium',
    headless: true,
    locale: 'it-IT',
    timezoneId: 'Europe/Rome',
    viewport: { width: 1280, height: 900 },
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'off'
  },

  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium' }
    }
  ]
})
