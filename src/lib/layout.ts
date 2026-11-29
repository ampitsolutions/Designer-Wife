import { Platform, StyleSheet, useWindowDimensions } from 'react-native';

/** Widest a form or detail page gets on a big screen; on phones this is wider than the screen so it has no effect. */
export const PAGE_MAX_WIDTH = 720;

/** Widest the main tabs (closet grid, outfit/trip/event lists) get on iPad or a computer. */
export const WIDE_MAX_WIDTH = 1100;

/** Target size of a closet photo tile; the grid fits as many columns as it can (3 to 8). Bigger on tablets. */
export const TILE_TARGET = 140;
export const TILE_TARGET_TABLET = 180;
export const MIN_COLUMNS = 3;
export const MAX_COLUMNS = 8;

/** Largest an item photo gets on its own page (keeps iPad portrait from showing a 720pt square). */
export const PHOTO_MAX_SIZE = 440;

export function gridColumns(width: number, target = TILE_TARGET) {
  return Math.max(MIN_COLUMNS, Math.min(MAX_COLUMNS, Math.floor(width / target)));
}

/** Card columns for list screens: 1 on phones, 2 on iPad portrait, 3 on wide screens. */
export function cardColumns(contentWidth: number) {
  return contentWidth >= 1000 ? 3 : contentWidth >= 640 ? 2 : 1;
}

/** Splits a list into rows of n (for card grids that also have full-width section headers). */
export function chunk<T>(list: T[], n: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < list.length; i += n) rows.push(list.slice(i, i + n));
  return rows;
}

/** Tablet = iPad, or any screen whose short side is at least 600 points. */
export function isTabletSize(width: number, height: number) {
  return (Platform.OS === 'ios' && Platform.isPad) || Math.min(width, height) >= 600;
}

export function useIsTablet() {
  const { width, height } = useWindowDimensions();
  return isTabletSize(width, height);
}

/**
 * Width of the centred content area on the main tabs and the side margin around it, so headers
 * line up with the content below them. `pad` is the normal phone padding.
 */
export function useWideLayout(pad = 12) {
  const { width } = useWindowDimensions();
  const content = Math.min(width, WIDE_MAX_WIDTH);
  return { content, side: Math.max(pad, (width - WIDE_MAX_WIDTH) / 2 + pad), columns: cardColumns(content - pad * 2) };
}

/** Spread into a scroll/list contentContainerStyle to centre content at a readable width. */
export const page = StyleSheet.create({
  page: { width: '100%', maxWidth: PAGE_MAX_WIDTH, alignSelf: 'center' },
}).page;

/** Same, at the wider width used by the main tabs. */
export const wide = StyleSheet.create({
  wide: { width: '100%', maxWidth: WIDE_MAX_WIDTH, alignSelf: 'center' },
}).wide;
