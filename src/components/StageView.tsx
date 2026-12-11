import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { STAGE_WEATHER_PLACE } from '@/config';
import { Alert } from '@/lib/alert';
import { today } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import type { Item } from '@/lib/items';
import { createOutfit } from '@/lib/outfits';
import { groupByLayer, LAYER_LABEL, layersFor, lookName, matchScore, pickIndex, seasonOf, type Layer, type Mode } from '@/lib/stage';
import { describe, todayWeather, type DayWeather } from '@/lib/weather';
import { C, F, R } from '@/theme';
import { CutoutImage } from './CutoutImage';
import { Icon } from './Icon';
import { Button } from './ui';

const WIDE_MIN = 1000; // side-by-side layout from this width (iPad landscape, computer)
const COLUMN_MAX = 640; // single-column width cap (iPad portrait)
const PANEL_W = 420;
const SWIPE = 40;

/** Swipe left/right to change; tap to open. The piece follows the finger while dragging. */
function Swipe({
  onSwipe,
  onPress,
  children,
  label,
  style,
}: {
  onSwipe: (dir: 1 | -1) => void;
  onPress?: () => void;
  children: React.ReactNode;
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  const dx = useRef(new Animated.Value(0)).current;
  const swipe = useRef(onSwipe);
  swipe.current = onSwipe;
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderMove: Animated.event([null, { dx }], { useNativeDriver: false }),
        onPanResponderRelease: (_, g) => {
          if (g.dx <= -SWIPE) swipe.current(1);
          else if (g.dx >= SWIPE) swipe.current(-1);
          Animated.spring(dx, { toValue: 0, useNativeDriver: false, bounciness: 6 }).start();
        },
        onPanResponderTerminate: () => Animated.spring(dx, { toValue: 0, useNativeDriver: false }).start(),
      }),
    [dx],
  );
  return (
    <Animated.View {...responder.panHandlers} style={[style, { transform: [{ translateX: dx }] }]}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Swipe left or right to change">
        {children}
      </Pressable>
    </Animated.View>
  );
}

function useTodayWeather() {
  const [w, setW] = useState<DayWeather | null>(null);
  useEffect(() => {
    todayWeather(STAGE_WEATHER_PLACE).then(setW).catch(() => setW(null));
  }, []);
  return w;
}

/**
 * The Stage: mix & match on the Closet tab. One row per layer (top, bottom, shoes…), swipe or tap the arrows
 * to change a piece, lock what you like, shuffle the rest, save as an outfit.
 */
export function StageView({
  items,
  ownerId,
  canEdit,
  saveOwnerId,
}: {
  items: Item[];
  ownerId: string;
  canEdit: boolean;
  /** Whose outfits a saved look goes into (yours when the closet is view-only). */
  saveOwnerId: string | null;
}) {
  const [width, setWidth] = useState(0);
  const wideLayout = width >= WIDE_MIN;
  const groups = useMemo(() => groupByLayer(items), [items]);
  const [mode, setMode] = useState<Mode>('separates');
  const [withLayer, setWithLayer] = useState(false);
  const [pick, setPick] = useState<Partial<Record<Layer, string>>>({});
  const [locks, setLocks] = useState<Partial<Record<Layer, boolean>>>({});
  const [saving, setSaving] = useState(false);
  const season = seasonOf(today());
  const weather = useTodayWeather();

  useEffect(() => {
    setPick({});
    setLocks({});
  }, [ownerId]);

  const layers = layersFor(mode, withLayer);
  const indexOf = (l: Layer) => {
    const list = groups[l];
    if (!list.length) return -1;
    const i = list.findIndex((x) => x.id === pick[l]);
    return i >= 0 ? i : 0;
  };
  const current = (l: Layer): Item | undefined => groups[l][indexOf(l)];
  const move = (l: Layer, d: 1 | -1) => {
    const list = groups[l];
    if (list.length < 2) return;
    const n = (indexOf(l) + d + list.length) % list.length;
    setPick((p) => ({ ...p, [l]: list[n].id }));
  };
  const shuffle = () => {
    const next = { ...pick };
    for (const l of layers) {
      if (locks[l]) continue;
      const i = pickIndex(groups[l], season);
      if (i >= 0) next[l] = groups[l][i].id;
    }
    setPick(next);
  };
  const chosen = layers.map(current).filter((i): i is Item => !!i);
  const { score, verdict } = matchScore(chosen, season);
  const open = (i?: Item) => i && router.push(`/item/${i.id}`);

  async function save() {
    if (!saveOwnerId || !chosen.length) return;
    setSaving(true);
    try {
      const id = await createOutfit(
        { owner_id: saveOwnerId, name: lookName(chosen.map((i) => i.name)), occasion: null, is_favourite: false, shared: false },
        chosen.map((i) => i.id),
      );
      router.push(`/outfit/${id}`);
    } catch (e) {
      Alert.alert('Could not save the look', errorText(e));
    } finally {
      setSaving(false);
    }
  }

  // Stage size and where each piece sits on it.
  const stageW = Math.max(0, wideLayout ? Math.min(width, 1240) - 32 - 16 - PANEL_W : Math.min(width - 32, COLUMN_MAX));
  const stageH = wideLayout ? 560 : Math.round(Math.min(400, Math.max(270, stageW * 0.8)));
  const box = (top: number, h: number, w = h * 1.05) => ({ top: stageH * top, height: stageH * h, width: Math.min(stageW * 0.62, stageH * w) });
  const spots: Partial<Record<Layer, ReturnType<typeof box>>> =
    mode === 'onepiece'
      ? { onepiece: box(0.05, 0.72, 0.8), shoes: box(0.79, 0.17) }
      : { top: box(0.05, 0.4), bottom: box(0.4, 0.38, 0.9), shoes: box(0.79, 0.17) };

  const stage = (
    <View style={[styles.stage, { width: stageW, height: stageH }]} accessibilityLabel="Outfit preview">
      <View style={[styles.plinth, { width: stageW * 0.6, left: stageW * 0.2 }]} />
      {withLayer && current('layer') && (
        <View style={[styles.piece, { left: 12, top: stageH * 0.2, width: stageW * 0.3, height: stageH * 0.42 }]}>
          <Swipe onSwipe={(d) => move('layer', d)} onPress={() => open(current('layer'))} label={`Layer: ${current('layer')?.name ?? ''}`}>
            <CutoutImage item={current('layer')!} width={stageW * 0.3} height={stageH * 0.42} />
          </Swipe>
        </View>
      )}
      {(Object.keys(spots) as Layer[]).map((l) => {
        const it = current(l);
        const s = spots[l]!;
        if (!it) return null;
        return (
          <View key={l} style={[styles.piece, { top: s.top, left: (stageW - s.width) / 2, width: s.width, height: s.height }]}>
            <Swipe onSwipe={(d) => move(l, d)} onPress={() => open(it)} label={`${LAYER_LABEL[l]}: ${it.name ?? ''}`}>
              <CutoutImage item={it} width={s.width} height={s.height} />
            </Swipe>
          </View>
        );
      })}
      {score > 0 && (
        <View style={styles.score}>
          <Text style={styles.scoreNum}>{score}</Text>
          <Text style={styles.scoreText}>{verdict}</Text>
          <View style={styles.meter}>
            <View style={[styles.meterFill, { width: `${score}%` }]} />
          </View>
        </View>
      )}
      {weather && (
        <View style={styles.weather}>
          <Text style={styles.weatherTemp}>{weather.max}°</Text>
          <Text style={styles.weatherText}>{describe(weather.code).text}</Text>
        </View>
      )}
    </View>
  );

  const controls = (
    <View style={[styles.controls, wideLayout ? { width: PANEL_W } : { width: stageW }]}>
      <View style={styles.modeRow}>
        <View style={styles.segment} accessibilityRole="tablist">
          {(['separates', 'onepiece'] as Mode[]).map((m) => (
            <Pressable key={m} onPress={() => setMode(m)} style={[styles.segBtn, mode === m && styles.segOn]} accessibilityRole="tab" accessibilityState={{ selected: mode === m }}>
              <Text style={[styles.segText, mode === m && styles.segTextOn]}>{m === 'separates' ? 'Separates' : 'Dress / set'}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => setWithLayer((v) => !v)} style={[styles.chip, withLayer && styles.chipOn]} accessibilityRole="switch" accessibilityState={{ checked: withLayer }}>
          <Text style={[styles.chipText, withLayer && styles.chipTextOn]}>{withLayer ? 'Layer on' : '+ Layer'}</Text>
        </Pressable>
      </View>

      {layers.map((l) => {
        const list = groups[l];
        const i = indexOf(l);
        const label = LAYER_LABEL[l];
        if (!list.length) {
          return (
            <View key={l} style={[styles.row, styles.rowEmpty]}>
              <Text style={styles.rowLabel}>{label.toUpperCase()}</Text>
              <Text style={styles.emptyText}>No {label.toLowerCase()} yet</Text>
              {canEdit && <Button title="Add" variant="soft" onPress={() => router.push('/item/new')} />}
            </View>
          );
        }
        const near = list.length >= 3 ? [-1, 0, 1] : list.length === 2 ? [0, 1] : [0];
        return (
          <View key={l} style={styles.row}>
            <View style={styles.rowHead}>
              <Text style={styles.rowLabel}>{label.toUpperCase()}</Text>
              <Text style={styles.rowCount}>
                {i + 1} of {list.length}
              </Text>
            </View>
            <Pressable onPress={() => move(l, -1)} style={styles.arrow} disabled={list.length < 2} accessibilityLabel={`Previous ${label.toLowerCase()}`} hitSlop={6}>
              <Icon name="chevronLeft" size={22} color={list.length < 2 ? C.borderStrong : C.ink} />
            </Pressable>
            <Swipe style={{ flex: 1 }} onSwipe={(d) => move(l, d)} onPress={() => open(list[i])} label={`${label}: ${list[i].name ?? ''}`}>
              <View style={styles.strip}>
                {near.map((o) => {
                  const it = list[(i + o + list.length) % list.length];
                  const cur = o === 0;
                  return (
                    <View key={`${o}-${it.id}`} style={[styles.thumb, cur ? styles.thumbCur : styles.thumbSide]}>
                      <CutoutImage item={it} width={cur ? 50 : 30} height={cur ? 50 : 30} />
                    </View>
                  );
                })}
              </View>
            </Swipe>
            <Pressable onPress={() => move(l, 1)} style={styles.arrow} disabled={list.length < 2} accessibilityLabel={`Next ${label.toLowerCase()}`} hitSlop={6}>
              <Icon name="chevronRight" size={22} color={list.length < 2 ? C.borderStrong : C.ink} />
            </Pressable>
            <Pressable
              onPress={() => setLocks((s) => ({ ...s, [l]: !s[l] }))}
              style={[styles.lock, locks[l] && styles.lockOn]}
              accessibilityRole="switch"
              accessibilityState={{ checked: !!locks[l] }}
              accessibilityLabel={`Keep this ${label.toLowerCase()} when shuffling`}
            >
              <Icon name={locks[l] ? 'lock' : 'unlock'} size={18} color={C.ink} />
            </Pressable>
          </View>
        );
      })}

      <View style={styles.actions}>
        <Pressable onPress={shuffle} style={styles.shuffle} accessibilityRole="button">
          <Icon name="shuffle" size={18} color={C.ink} />
          <Text style={styles.shuffleText}>Shuffle</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Button title={canEdit ? 'Save outfit' : 'Save to my outfits'} onPress={save} busy={saving} disabled={saving || chosen.length < 2 || !saveOwnerId} />
        </View>
      </View>
      {chosen.length > 0 && (
        <Text style={styles.names} numberOfLines={2}>
          {chosen.map((c) => c.name || c.type).join(' · ')}
        </Text>
      )}
    </View>
  );

  return (
    <ScrollView
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      contentContainerStyle={[styles.wrap, wideLayout && styles.wrapWide]}
      showsVerticalScrollIndicator={false}
    >
      {width > 0 && (
        <>
          {stage}
          {controls}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 12, paddingBottom: 48, alignItems: 'center' },
  wrapWide: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 16 },
  stage: { borderRadius: 28, backgroundColor: C.stage, overflow: 'hidden' },
  plinth: { position: 'absolute', bottom: 14, height: 26, borderRadius: 13, backgroundColor: C.stagePlinth },
  piece: { position: 'absolute' },
  score: { position: 'absolute', top: 14, left: 14, width: 90 },
  scoreNum: { fontFamily: F.display, fontSize: 36, color: C.primary, lineHeight: 40 },
  scoreText: { fontFamily: F.body, fontSize: 12, color: C.onStageMuted },
  meter: { marginTop: 6, height: 4, borderRadius: 2, backgroundColor: C.stagePlinth },
  meterFill: { height: 4, borderRadius: 2, backgroundColor: C.primary },
  weather: { position: 'absolute', top: 14, right: 14, minWidth: 70, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 14, backgroundColor: C.stagePlinth, alignItems: 'center' },
  weatherTemp: { fontFamily: F.semibold, fontSize: 20, color: C.onStage },
  weatherText: { fontFamily: F.body, fontSize: 11, color: C.onStageMuted },
  controls: { gap: 8 },
  modeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  segment: { flexDirection: 'row', padding: 3, borderRadius: R.pill, backgroundColor: C.surface },
  segBtn: { minHeight: 36, paddingHorizontal: 14, borderRadius: R.pill, justifyContent: 'center' },
  segOn: { backgroundColor: C.ink },
  segText: { fontFamily: F.semibold, fontSize: 14, color: C.ink },
  segTextOn: { color: C.white },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: R.pill, borderWidth: 1.5, borderColor: C.borderStrong, backgroundColor: C.card, justifyContent: 'center' },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontFamily: F.medium, fontSize: 14, color: C.ink },
  chipTextOn: { color: C.white },
  row: { minHeight: 76, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 8, gap: 4 },
  rowEmpty: { gap: 10 },
  rowHead: { width: 56 },
  rowLabel: { fontFamily: F.semibold, fontSize: 11, letterSpacing: 1.4, color: C.accentText },
  rowCount: { fontFamily: F.body, fontSize: 12, color: C.muted },
  emptyText: { flex: 1, fontFamily: F.body, color: C.muted },
  arrow: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  strip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minWidth: 128 },
  thumb: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumbCur: { width: 60, height: 60, borderRadius: 16, borderWidth: 2, borderColor: C.primary, backgroundColor: C.surface },
  thumbSide: { width: 38, height: 38, borderRadius: 10, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg, opacity: 0.8 },
  lock: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface },
  lockOn: { backgroundColor: C.primary },
  actions: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 4 },
  shuffle: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 20, borderRadius: R.pill, borderWidth: 1.5, borderColor: C.ink },
  shuffleText: { fontFamily: F.semibold, fontSize: 15, color: C.ink },
  names: { fontFamily: F.body, fontSize: 13, color: C.muted, textAlign: 'center' },
});
