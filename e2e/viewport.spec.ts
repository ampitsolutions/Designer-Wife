// Viewport tests: opens the main screens at phone and iPad sizes, fails if any text is cut off
// (like the half-hidden type chips and tab labels), and saves a screenshot of each for a quick look.
import { expect, test, type Page } from '@playwright/test';
import { mockBackend } from './mock';

const SCREENS: { name: string; path: string; ready: string }[] = [
  { name: 'closet', path: '/', ready: 'Filters' },
  { name: 'outfits', path: '/outfits', ready: 'Fall brunch' },
  { name: 'trips', path: '/trips', ready: 'Lisbon getaway' },
  { name: 'calendar', path: '/calendar', ready: 'Diwali dinner' },
  { name: 'item', path: '/item/item-0', ready: 'Not worn yet' },
  { name: 'settings', path: '/settings', ready: 'Settings' },
];

/** Text that is partly hidden: by a parent that clips (overflow hidden) or by the bottom/top of the screen. */
async function clippedText(page: Page) {
  return page.evaluate(() => {
    const problems: string[] = [];
    const vh = window.innerHeight;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent?.trim();
      const el = n.parentElement;
      if (!text || !el) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || Number(style.opacity) === 0) continue;

      let scrolled = false; // inside a vertical scroller: rows cut at its edge are normal.
      for (let a: HTMLElement | null = el; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.display === 'none') break;
        if (cs.overflowY === 'auto' || cs.overflowY === 'scroll') {
          scrolled = true;
          break;
        }
        if (cs.overflowY === 'hidden' || cs.overflowY === 'clip') {
          const b = a.getBoundingClientRect();
          const outside = r.bottom <= b.top || r.top >= b.bottom; // fully hidden: e.g. inactive tab
          if (outside) break;
          if (r.top < b.top - 1 || r.bottom > b.bottom + 1) {
            problems.push(`"${text.slice(0, 30)}" cut by its container (${Math.round(r.top)}–${Math.round(r.bottom)} vs ${Math.round(b.top)}–${Math.round(b.bottom)})`);
            break;
          }
        }
      }
      if (!scrolled && r.top < vh && (r.bottom > vh + 1 || r.top < -1)) {
        problems.push(`"${text.slice(0, 30)}" runs off the screen (${Math.round(r.top)}–${Math.round(r.bottom)}, screen ${vh})`);
      }
    }
    return [...new Set(problems)];
  });
}

for (const screen of SCREENS) {
  test(`${screen.name} fits the screen`, async ({ page }, info) => {
    await mockBackend(page);
    const log: string[] = [];
    page.on('console', (m) => m.type() === 'error' && log.push(`console: ${m.text()}`));
    page.on('pageerror', (e) => log.push(`page error: ${e.message}`));
    page.on('requestfailed', (r) => log.push(`failed: ${r.method()} ${r.url()} ${r.failure()?.errorText}`));
    page.on('response', (r) => r.url().includes('supabase') && log.push(`${r.status()} ${r.request().method()} ${r.url().slice(0, 120)}`));
    await page.goto(`.${screen.path}`);
    try {
      await expect(page.getByText(screen.ready, { exact: true }).first()).toBeVisible({ timeout: 20_000 });
    } catch (e) {
      // Shown in the CI log: what the page said and which requests went wrong.
      console.log(`--- ${screen.name} @ ${page.url()}\n${(await page.locator('body').innerText()).slice(0, 400)}\n${log.join('\n')}`);
      throw e;
    }
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(400); // let images and fonts settle

    await page.screenshot({ path: info.outputPath(`${screen.name}.png`) });
    await info.attach(`${screen.name}.png`, { path: info.outputPath(`${screen.name}.png`), contentType: 'image/png' });

    expect(await clippedText(page)).toEqual([]);
  });
}

test('tab bar labels are fully visible', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only');
  await mockBackend(page);
  await page.goto('./');
  for (const label of ['Closet', 'Outfits', 'Trips', 'Calendar']) {
    const tab = page.getByRole('tab', { name: label }).or(page.getByRole('link', { name: label })).last();
    await expect(tab).toBeVisible({ timeout: 20_000 });
    const box = await tab.boundingBox();
    const vh = page.viewportSize()!.height;
    expect(box && box.y + box.height, `${label} tab inside the screen`).toBeLessThanOrEqual(vh + 1);
  }
});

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
