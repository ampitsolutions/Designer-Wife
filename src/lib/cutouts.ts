import { AI_CALL_SPACING_MS, CUTOUT_PHOTO_WIDTH } from '@/config';
import { findOutline, withRetry } from './ai';
import { ensureUrls, patchItem, photoUrlFor } from './closet';
import { setItemCutout, type Cutout, type Item } from './items';
import { prepare, rawFromUrl } from './photos';

/**
 * Background queue that asks the stylist AI (free tier) to trace each garment's outline,
 * one photo at a time, spaced out to stay under the free rate limit.
 * The photo itself is never changed; the app clips it to the outline when showing it.
 */
const queue: Item[] = [];
const tried = new Set<string>(); // per app session, so a failing photo isn't retried in a loop
let running = false;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const hasOutline = (i: Pick<Item, 'cutout'>): i is Pick<Item, 'cutout'> & { cutout: Extract<Cutout, { outline: unknown }> } =>
  !!i.cutout && 'outline' in i.cutout && i.cutout.outline.length >= 3;

/** Adds items whose photos haven't been traced yet. Safe to call often. */
export function queueCutouts(items: Item[]) {
  for (const i of items) {
    if (!i.photo_key || i.cutout || tried.has(`${i.id}:${i.photo_key}`)) continue;
    tried.add(`${i.id}:${i.photo_key}`);
    queue.push(i);
  }
  if (!running) void run();
}

async function run() {
  running = true;
  try {
    while (queue.length) {
      const item = queue.shift()!;
      try {
        await makeCutout(item);
      } catch (e) {
        console.warn('Cut-out failed', item.id, e);
      }
      if (queue.length) await sleep(AI_CALL_SPACING_MS);
    }
  } finally {
    running = false;
  }
}

async function makeCutout(item: Item) {
  if (!item.photo_key) return;
  await ensureUrls([item.photo_key]);
  const url = photoUrlFor(item.photo_key);
  if (!url) return;
  const raw = await rawFromUrl(url);
  const photo = await prepare(raw, { maxWidth: CUTOUT_PHOTO_WIDTH });
  const outline = await withRetry(() => findOutline(photo, item.type));
  const cutout: Cutout = outline ? { v: 1, outline, ar: raw.height / raw.width } : { v: 1, none: true };
  await setItemCutout(item.id, cutout);
  patchItem(item.id, { cutout });
}
