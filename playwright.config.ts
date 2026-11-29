import { defineConfig, devices } from '@playwright/test';

// Browser tests run against the website build using the DEV Supabase project (see docs/DEV_ENVIRONMENT.md).
const PORT = 8090;
export const BASE = `http://localhost:${PORT}/Designer-Wife`;

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  workers: 1, // tests share the two dev logins
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `${BASE}/`,
    ...devices['iPhone 14'],
    browserName: 'chromium',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `node scripts/serve-web.js dist /Designer-Wife ${PORT}`,
    url: `${BASE}/`,
    reuseExistingServer: !process.env.CI,
  },
});
