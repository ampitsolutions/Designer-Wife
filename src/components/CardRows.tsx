import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { chunk } from '@/lib/layout';

/** A list section: optional heading, then cards. */
export type CardSection<T> = { key: string; title?: string; items: T[] };

/** One list row: a heading, or up to `columns` cards side by side. */
export type CardListRow<T> = { key: string; title: string; items?: undefined } | { key: string; title?: undefined; items: T[] };

/** Turns sections into list rows so cards sit 1, 2 or 3 to a row and headings span the full width. */
export function toCardRows<T>(sections: CardSection<T>[], columns: number, keyOf: (t: T) => string): CardListRow<T>[] {
  const rows: CardListRow<T>[] = [];
  for (const s of sections) {
    if (!s.items.length) continue;
    if (s.title) rows.push({ key: `h-${s.key}`, title: s.title });
    for (const group of chunk(s.items, columns)) rows.push({ key: group.map(keyOf).join('|'), items: group });
  }
  return rows;
}

/** Cards in one row, equal widths; empty slots keep the last row's cards the same size. */
export function CardRow<T>({ items, columns, gap = 12, render }: { items: T[]; columns: number; gap?: number; render: (t: T) => ReactNode }) {
  if (columns === 1) return <>{items.map((t, i) => <View key={i}>{render(t)}</View>)}</>;
  return (
    <View style={[styles.row, { gap }]}>
      {items.map((t, i) => (
        <View key={i} style={styles.cell}>
          {render(t)}
        </View>
      ))}
      {Array.from({ length: columns - items.length }, (_, i) => (
        <View key={`pad-${i}`} style={styles.cell} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch' },
  cell: { flex: 1, minWidth: 0 },
});
