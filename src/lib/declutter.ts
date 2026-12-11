import { DECLUTTER_UNUSED_MONTHS } from '@/config';

type ItemLike = { id: string; status: string; keep_until: string | null; created_at: string };

export type Suggestion<T> = { item: T; reason: string; months: number };

/** Months between two "YYYY-MM-DD" dates, rounded down. */
export function monthsBetween(from: string, to: string) {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm) - (td < fd ? 1 : 0);
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/**
 * Items worth reconsidering: not in any saved outfit (`usedIds`) and in the closet for at least
 * DECLUTTER_UNUSED_MONTHS. Skips items set aside or snoozed with "Keep". Oldest first.
 * (No wear logging: nobody logs every wear, so outfits are the signal.)
 */
export function declutterSuggestions<T extends ItemLike>(items: T[], usedIds: Set<string>, today: string): Suggestion<T>[] {
  const out: Suggestion<T>[] = [];
  for (const item of items) {
    if (item.status !== 'active') continue;
    if (item.keep_until && item.keep_until > today) continue;
    if (usedIds.has(item.id)) continue;
    const m = monthsBetween(item.created_at.slice(0, 10), today);
    if (m >= DECLUTTER_UNUSED_MONTHS) out.push({ item, months: m, reason: `Not in any outfit · added ${plural(m, 'month')} ago` });
  }
  return out.sort((a, b) => b.months - a.months);
}
