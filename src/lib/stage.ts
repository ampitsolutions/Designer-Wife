// Pure helpers for the Stage (mix & match on the Closet tab). No React Native imports, so `npx tsx` can test them.
import { FORMALITY_LEVELS, NEUTRAL_COLOURS, STAGE_LAYERS } from '@/config';

export type Layer = keyof typeof STAGE_LAYERS;
export type Mode = 'separates' | 'onepiece';

type Wearable = { id: string; type: string | null; colours: string[]; formality: string | null; seasons: string[] };

export const LAYER_LABEL: Record<Layer, string> = {
  layer: 'Layer',
  top: 'Top',
  bottom: 'Bottom',
  onepiece: 'Dress / set',
  shoes: 'Shoes',
};

/** Rows shown, top to bottom. */
export function layersFor(mode: Mode, withLayer: boolean): Layer[] {
  const body: Layer[] = mode === 'onepiece' ? ['onepiece'] : ['top', 'bottom'];
  return [...(withLayer ? (['layer'] as Layer[]) : []), ...body, 'shoes'];
}

/** Splits items into layers, keeping their order (newest first). */
export function groupByLayer<T extends Wearable>(items: T[]): Record<Layer, T[]> {
  const out = { layer: [], top: [], bottom: [], onepiece: [], shoes: [] } as Record<Layer, T[]>;
  for (const i of items) {
    for (const layer of Object.keys(STAGE_LAYERS) as Layer[]) {
      if ((STAGE_LAYERS[layer] as readonly string[]).includes(i.type ?? '')) out[layer].push(i);
    }
  }
  return out;
}

/** Northern-hemisphere season for a "YYYY-MM-DD" date. */
export function seasonOf(date: string): 'Spring' | 'Summer' | 'Fall' | 'Winter' {
  const m = Number(date.slice(5, 7));
  return m <= 2 || m === 12 ? 'Winter' : m <= 5 ? 'Spring' : m <= 8 ? 'Summer' : 'Fall';
}

const fitsSeason = (i: Wearable, season: string) => !i.seasons.length || i.seasons.includes(season);

/** A random index, preferring pieces that suit the season. -1 for an empty list. */
export function pickIndex(list: Wearable[], season: string, rand = Math.random): number {
  if (!list.length) return -1;
  const good = list.map((i, n) => (fitsSeason(i, season) ? n : -1)).filter((n) => n >= 0);
  const pool = good.length ? good : list.map((_, n) => n);
  return pool[Math.floor(rand() * pool.length)];
}

const isNeutral = (c: string) => NEUTRAL_COLOURS.some((n) => c.toLowerCase().includes(n));

/**
 * A quick, free "does this go together" score from colours, formality and season (no AI call).
 * One accent colour with neutrals scores best; clashing formality or off-season pieces score lower.
 */
export function matchScore(items: Wearable[], season: string): { score: number; verdict: string } {
  if (items.length < 2) return { score: 0, verdict: '' };
  let score = 72;

  const levels = [...new Set(items.map((i) => FORMALITY_LEVELS.indexOf((i.formality ?? '') as never)).filter((n) => n >= 0))];
  if (levels.length) {
    const spread = Math.max(...levels) - Math.min(...levels);
    score += spread === 0 ? 12 : spread === 1 ? 5 : -8;
  }

  const accents = new Set(items.map((i) => (i.colours[0] ?? '').toLowerCase()).filter((c) => c && !isNeutral(c)));
  score += accents.size === 0 ? 6 : accents.size === 1 ? 10 : accents.size === 2 ? 2 : -10;

  const off = items.filter((i) => !fitsSeason(i, season)).length;
  score += off ? -4 * off : 4;

  score = Math.max(55, Math.min(98, score));
  const verdict = score >= 88 ? 'Chef’s kiss' : score >= 78 ? 'Works well' : score >= 68 ? 'Easy and fine' : 'Bold choice';
  return { score, verdict };
}

/** Default outfit name from its pieces, e.g. "Black satin wrap top + white jeans". */
export function lookName(names: (string | null)[]): string {
  const parts = names.filter((n): n is string => !!n?.trim());
  if (!parts.length) return 'Stage look';
  return parts
    .slice(0, 3)
    .map((n, i) => (i === 0 ? n : n.charAt(0).toLowerCase() + n.slice(1)))
    .join(' + ');
}
