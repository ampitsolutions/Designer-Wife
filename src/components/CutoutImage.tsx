import { Image } from 'expo-image';
import { useId, useMemo } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { ClipPath, Defs, Image as SvgImage, Polygon } from 'react-native-svg';
import { usePhotoUrls } from '@/lib/closet';
import { hasOutline } from '@/lib/cutouts';
import type { Item } from '@/lib/items';
import { C, R } from '@/theme';

const UNIT = 1000; // the outline is drawn in a 1000-wide box

/**
 * An item photo cut out along the garment's outline (traced by the stylist AI), fitted inside width × height.
 * Falls back to the plain photo until the outline exists.
 */
export function CutoutImage({
  item,
  width,
  height,
  style,
}: {
  item: Pick<Item, 'id' | 'photo_key' | 'name' | 'type' | 'cutout'>;
  width: number;
  height: number;
  style?: StyleProp<ViewStyle>;
}) {
  const urls = usePhotoUrls();
  const url = item.photo_key ? urls[item.photo_key] : undefined;
  // clipPath ids must be unique on the page and safe inside url(#…)
  const clipId = `cut-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const shape = useMemo(() => {
    if (!hasOutline(item)) return null;
    const { outline, ar } = item.cutout;
    const h = UNIT * (ar > 0 ? ar : 1);
    const pts = outline.map(([x, y]) => [x * UNIT, y * h] as const);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const pad = Math.max(x1 - x0, y1 - y0) * 0.03;
    return {
      h,
      points: pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '),
      viewBox: `${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`,
    };
  }, [item]);

  if (!url) {
    return (
      <View style={[{ width, height }, styles.empty, style]}>
        <Text style={styles.fallback} numberOfLines={2}>
          {item.name || item.type || ''}
        </Text>
      </View>
    );
  }
  if (!shape) {
    return (
      <View style={[{ width, height }, styles.photoBox, style]}>
        <Image source={{ uri: url, cacheKey: item.photo_key ?? undefined }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={item.id} />
      </View>
    );
  }
  return (
    <View style={[{ width, height }, style]} accessible accessibilityLabel={item.name ?? item.type ?? 'Item'}>
      <Svg width={width} height={height} viewBox={shape.viewBox} preserveAspectRatio="xMidYMid meet">
        <Defs>
          <ClipPath id={clipId}>
            <Polygon points={shape.points} />
          </ClipPath>
        </Defs>
        <SvgImage href={url} x={0} y={0} width={UNIT} height={shape.h} preserveAspectRatio="none" clipPath={`url(#${clipId})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { borderRadius: R.sm, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  photoBox: { borderRadius: R.sm, overflow: 'hidden', backgroundColor: C.surface },
  fallback: { color: C.muted, fontSize: 12, textAlign: 'center', padding: 4 },
});
