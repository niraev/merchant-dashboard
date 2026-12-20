import { defineConfig, devices } from '@playwright/test'

const CI = Boolean(process.env.CI)

// "demo" runs against the static demo build, so it needs nothing else.
// "api" runs the same screens against the real Go API and Postgres.
const api = process.argv.some((a) => a === '--project=api')

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'demo', testMatch: 'demo.spec.ts', use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4173' } },
    { name: 'demo-phone', testMatch: 'demo.spec.ts', use: { ...devices['iPhone 15'], baseURL: 'http://localhost:4173' } },
    { name: 'api', testMatch: 'api.spec.ts', use: { ...devices['Desktop Chrome'], baseURL: process.env.DASHBOARD_URL ?? 'http://localhost:3000' } },
  ],
  ...(api ? {} : { webServer: { command: 'npm run build:demo && npx vite preview', url: 'http://localhost:4173', reuseExistingServer: !CI } }),
})
