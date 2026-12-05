// Checks the home-screen (PWA) setup: iPhone tags, manifest, icons and the service worker.
import { expect, test } from '@playwright/test';
import { mockBackend } from './mock';

// The screen tests block the service worker (in WebKit it hides requests from the fake backend); this one needs it.
test.use({ serviceWorkers: 'allow' });

test('installs as a home-screen app (PWA)', async ({ page, request, browserName }) => {
  await mockBackend(page);
  await page.goto('./');
  const head = page.locator('head');
  await expect(head.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/);
  await expect(head.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');
  await expect(head.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);

  const href = await head.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(new URL(href!, page.url()).toString())).json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.start_url).toBe('/Designer-Wife/');
  for (const icon of manifest.icons) {
    expect((await request.get(new URL(icon.src, page.url()).toString())).ok(), icon.src).toBeTruthy();
  }

  // Service workers are not available in every test browser; check where they are.
  if (browserName === 'chromium') {
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(scope).toMatch(/\/Designer-Wife\/$/);
  }
});
