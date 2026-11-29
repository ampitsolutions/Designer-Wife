import { DEDUPE_MAX_MATCHES, DEDUPE_MIN_SCORE } from '../config';
import type { Item, ItemExtras, ItemFields } from './items';

/**
 * Finds clothes already in a closet that look like a new one.
 * Fast by design: runs on the closet already loaded in memory (no network), and items are bucketed by type
 * so a new shirt is only compared with shirts. Build the index once per closet, then check many candidates.
 */
export type DupCandidate = Partial<Pick<Item, 'name' | 'type' | 'colours' | 'brand'>>;
export type DupMatch = { item: Item; score: number };

type Entry = { item: Item; tokens: Set<string>; colours: Set<string>; brand: string };
export type DupIndex = { byType: Map<string, Entry[]>; all: Entry[] };

const STOP = new Set([
  'a', 'an', 'the', 'and', 'with', 'for', 'of', 'in', 'my', 'new', 'mens', 'men', 'womens', 'women', 'ladies', 'unisex',
]);

const norm = (s: string | null | undefined) => (s ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').trim();

/** Name → comparable words: lower-case, no punctuation, no filler words, simple plurals folded. */
export function tokens(name: string | null | undefined): Set<string> {
  const out = new Set<string>();
  for (const raw of norm(name).replace(/['’]/g, '').split(/[^a-z0-9]+/)) {
    if (!raw || STOP.has(raw)) continue;
    out.add(raw.length > 3 && raw.endsWith('s') && !raw.endsWith('ss') ? raw.slice(0, -1) : raw);
  }
  return out;
}

const colourSet = (cs: string[] | null | undefined) => new Set((cs ?? []).map(norm).filter(Boolean));

function overlap(a: Set<string>, b: Set<string>) {
  let shared = 0;
  for (const x of a) if (b.has(x)) shared++;
  return { shared, union: a.size + b.size - shared };
}

const entry = (item: Item): Entry => ({ item, tokens: tokens(item.name), colours: colourSet(item.colours), brand: norm(item.brand) });

/** Index a closet once (only items currently in it). */
export function buildDupIndex(items: Item[]): DupIndex {
  const byType = new Map<string, Entry[]>();
  const all: Entry[] = [];
  for (const it of items) {
    if (it.status !== 'active') continue;
    const e = entry(it);
    all.push(e);
    const t = norm(it.type);
    if (!byType.has(t)) byType.set(t, []);
    byType.get(t)!.push(e);
  }
  return { byType, all };
}

/** 0…1 similarity. Name carries most weight; a colour clash or a different brand pulls it down. */
function score(c: { tokens: Set<string>; colours: Set<string>; brand: string; type: string }, e: Entry): number {
  const name = c.tokens.size && e.tokens.size ? (() => {
    const o = overlap(c.tokens, e.tokens);
    return o.shared / o.union;
  })() : 0;
  if (name === 0) return 0; // without any shared word in the name, it's not worth asking

  let colour = 0.5; // unknown
  let clash = false;
  if (c.colours.size && e.colours.size) {
    const o = overlap(c.colours, e.colours);
    colour = o.shared / o.union;
    clash = o.shared === 0;
  }
  let s = 0.6 * name + 0.25 * colour + (c.type && norm(e.item.type) === c.type ? 0.15 : 0);
  if (c.brand && e.brand) s += c.brand === e.brand ? 0.1 : -0.2;
  if (clash) s *= 0.5; // black tee vs white tee: different items
  return Math.max(0, Math.min(1, s));
}

/** Best matches for a new item, most similar first. Pass `ignoreId` to skip the item itself. */
export function findSimilar(index: DupIndex, cand: DupCandidate, ignoreId?: string): DupMatch[] {
  const c = { tokens: tokens(cand.name), colours: colourSet(cand.colours), brand: norm(cand.brand), type: norm(cand.type) };
  if (!c.tokens.size) return [];
  // Same type only when we know it; otherwise compare with everything.
  const pool = c.type ? (index.byType.get(c.type) ?? []).concat(index.byType.get('') ?? []) : index.all;
  const out: DupMatch[] = [];
  for (const e of pool) {
    if (e.item.id === ignoreId) continue;
    const s = score(c, e);
    if (s >= DEDUPE_MIN_SCORE) out.push({ item: e.item, score: s });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, DEDUPE_MAX_MATCHES);
}

const union = (a: string[], b: string[]) => {
  const seen = new Set(a.map((x) => x.toLowerCase()));
  return [...a, ...b.filter((x) => !seen.has(x.toLowerCase()))];
};

/** What the existing item becomes when updated with a new copy: new details win, lists are combined. */
export function mergeFields(existing: Item, incoming: ItemFields & ItemExtras): ItemFields & ItemExtras {
  const pick = <T,>(n: T | null | undefined, o: T | null) => (n === null || n === undefined || n === '' ? o : n);
  return {
    name: pick(incoming.name, existing.name),
    type: pick(incoming.type, existing.type),
    formality: pick(incoming.formality, existing.formality),
    notes: pick(incoming.notes, existing.notes),
    colours: union(existing.colours, incoming.colours ?? []),
    tags: union(existing.tags, incoming.tags ?? []),
    occasions: union(existing.occasions, incoming.occasions ?? []),
    seasons: union(existing.seasons, incoming.seasons ?? []),
    brand: pick(incoming.brand, existing.brand),
    size: pick(incoming.size, existing.size),
    retailer: pick(incoming.retailer, existing.retailer),
    purchased_on: pick(incoming.purchased_on, existing.purchased_on),
  };
}
