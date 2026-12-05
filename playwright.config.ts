// Viewport tests for the website build. Run: npm run test:web (builds a test copy with a fake backend first).
// CI (deploy-web.yml) runs these on iPhone/iPad sizes in Chromium and WebKit (Safari's engine) before publishing.
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const BASE = '/Designer-Wife';
// Locally you can point at an installed Chrome: PW_CHROME_PATH=/usr/bin/google-chrome
const chromePath = process.env.PW_CHROME_PATH;
const chromium = chromePath ? { launchOptions: { executablePath: chromePath } } : {};
const webkit = !chromePath; // WebKit needs `npx playwright install webkit`

const phones = [
  ['iPhone SE', devices['iPhone SE']],
  ['iPhone 15', devices['iPhone 15']],
  ['iPhone 15 Pro Max', devices['iPhone 15 Pro Max']],
  ['iPad', devices['iPad (gen 7)']],
] as const;

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}${BASE}/`,
    trace: 'retain-on-failure',
    // Requests sent through the service worker skip Playwright's fake backend in WebKit; pwa.spec.ts turns it back on.
    serviceWorkers: 'block',
  },
  webServer: {
    command: `node scripts/serve-web.mjs dist-test ${BASE} ${PORT}`,
    url: `http://localhost:${PORT}${BASE}/`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    // Same screen sizes as the real devices, rendered by Chromium (fast) …
    ...phones.map(([name, d]) => ({
      name: `${name} · chromium`,
      use: { ...d, defaultBrowserType: 'chromium' as const, browserName: 'chromium' as const, ...chromium },
    })),
    // … and by WebKit, the engine inside iPhone Safari and home-screen apps.
    ...(webkit ? phones.map(([name, d]) => ({ name: `${name} · webkit`, use: { ...d } })) : []),
  ],
});
