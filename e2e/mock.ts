// Fake Supabase for the viewport tests: a signed-in user, a few closet items, a trip and an event.
// The test build points EXPO_PUBLIC_SUPABASE_URL at MOCK_URL, so nothing touches the real project.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';

export const MOCK_URL = 'https://test.supabase.co';
export const ME = '11111111-1111-1111-1111-111111111111';
export const PARTNER = '22222222-2222-2222-2222-222222222222';

const photo = readFileSync(join(__dirname, '..', 'assets', 'icon.png'));
const now = new Date().toISOString();
const day = (offset: number) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);

const ITEM_TYPES = ['Top', 'Bottom', 'Dress', 'Outerwear', 'Shoes', 'Ethnic wear', 'Bag', 'Accessory'];
const items = Array.from({ length: 14 }, (_, i) => ({
  id: `item-${i}`,
  owner_id: ME,
  name: `Item ${i + 1}`,
  photo_key: `${ME}/item-${i}.jpg`,
  type: ITEM_TYPES[i % ITEM_TYPES.length],
  colours: ['brown', 'yellow', 'black'].slice(0, (i % 3) + 1),
  tags: [],
  occasions: ['Casual'],
  seasons: ['Fall'],
  formality: 'Casual',
  notes: null,
  status: 'active',
  keep_until: null,
  brand: null,
  size: null,
  retailer: null,
  purchased_on: null,
  source: 'photo',
  created_at: now,
  // Every other item has a traced outline, so the Stage draws both cut-outs and plain photos.
  cutout: i % 2 === 0 ? { v: 1, outline: [[0.2, 0.1], [0.8, 0.1], [0.9, 0.9], [0.1, 0.9]], ar: 1 } : null,
}));

const tables: Record<string, unknown[]> = {
  profiles: [
    { id: ME, display_name: 'Bhargavi' },
    { id: PARTNER, display_name: 'neelpatel3108.pn' },
  ],
  closet_managers: [{ owner_id: PARTNER, manager_id: ME, access: 'edit' }],
  items,
  outfits: [
    {
      id: 'outfit-1',
      owner_id: ME,
      name: 'Fall brunch',
      occasion: 'Casual',
      is_favourite: true,
      shared: false,
      created_at: now,
      outfit_items: items.slice(0, 3).map((it) => ({ items: it })),
    },
  ],
  outfit_items: [],
  wear_logs: [],
  item_wear: [],
  events: [{ id: 'ev-1', owner_id: ME, title: 'Diwali dinner', event_date: day(5), outfit_id: null, notes: null, created_at: now }],
  trips: [
    {
      id: 'trip-1',
      owner_id: ME,
      name: 'Lisbon getaway',
      destination: 'Lisbon',
      place_label: 'Lisbon, Portugal',
      latitude: 38.72,
      longitude: -9.14,
      start_date: day(20),
      end_date: day(25),
      itinerary: null,
      created_at: now,
    },
  ],
  trip_days: [],
  trip_day_items: [],
  trip_members: [],
  packing_lines: [],
};

const user = { id: ME, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: {}, user_metadata: {}, created_at: now };
const session = {
  access_token: 'test-token',
  refresh_token: 'test-refresh',
  token_type: 'bearer',
  expires_in: 3600 * 24 * 365,
  expires_at: Math.floor(Date.now() / 1000) + 3600 * 24 * 365,
  user,
};

/** Signs in (via saved session) and answers every Supabase and weather request with fixtures. */
export async function mockBackend(page: Page) {
  await page.addInitScript((s) => {
    localStorage.setItem('sb-test-auth-token', JSON.stringify(s));
  }, session);

  // WebKit applies CORS to mocked responses (Chromium doesn't), so answer preflights and allow every origin.
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'access-control-expose-headers': '*',
  };
  await page.route(`${MOCK_URL}/**`, async (original) => {
    const asked = original.request().headers()['access-control-request-headers'];
    if (original.request().method() === 'OPTIONS')
      return original.fulfill({ status: 204, headers: { ...cors, ...(asked ? { 'access-control-allow-headers': asked } : {}) } });
    const route = {
      request: () => original.request(),
      fulfill: (r: Parameters<typeof original.fulfill>[0] = {}) => original.fulfill({ ...r, headers: { ...cors, ...r.headers } }),
    };
    const url = new URL(route.request().url());
    const p = url.pathname;
    if (p.startsWith('/rest/v1/')) {
      const rows = tables[p.split('/')[3]] ?? [];
      const single = (route.request().headers()['accept'] ?? '').includes('vnd.pgrst.object');
      const ownerFilter = url.searchParams.get('owner_id');
      const filtered = ownerFilter?.startsWith('eq.') ? rows.filter((r: any) => r.owner_id === ownerFilter.slice(3)) : rows;
      return route.fulfill({ json: single ? (filtered[0] ?? null) : filtered });
    }
    if (p.startsWith('/storage/v1/object/sign/') && route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as { paths?: string[] } | null;
      const paths = body?.paths ?? [];
      return route.fulfill({
        json: paths.map((path) => ({ path, signedURL: `/object/sign/wardrobe-photos/${path}?token=t`, error: null })),
      });
    }
    if (p.includes('/object/')) return route.fulfill({ body: photo, contentType: 'image/png' });
    if (p === '/auth/v1/user') return route.fulfill({ json: user });
    if (p.startsWith('/auth/v1/')) return route.fulfill({ json: session });
    return route.fulfill({ json: {} });
  });

  // Weather: a flat forecast so the trip screens render without the network.
  await page.route('https://*.open-meteo.com/**', (route) =>
    route.fulfill({ headers: cors, json: { daily: { time: [], temperature_2m_max: [], temperature_2m_min: [], precipitation_probability_max: [], weather_code: [] } } }),
  );
}
