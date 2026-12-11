import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ClosetBrowser } from '@/components/ClosetBrowser';
import { Icon } from '@/components/Icon';
import { MenuSheet, type MenuSection } from '@/components/MenuSheet';
import { StageView } from '@/components/StageView';
import { Empty, Fab } from '@/components/ui';
import { useCloset } from '@/lib/closet';
import { queueCutouts } from '@/lib/cutouts';
import { today } from '@/lib/dates';
import { declutterSuggestions } from '@/lib/declutter';
import { usePeople } from '@/lib/people';
import { useUsedItemIds } from '@/lib/outfits';
import { C, F, R } from '@/theme';

type View_ = 'stage' | 'grid';
const VIEW_KEY = 'dw.closetView';

export default function ClosetScreen() {
  const { me, viewable, viewing, viewingId, setActive } = usePeople();
  const closet = useCloset(viewingId);
  const canEdit = !!viewing?.canEdit;
  const [view, setView] = useState<View_>('stage');
  useEffect(() => {
    AsyncStorage.getItem(VIEW_KEY).then((v) => (v === 'grid' || v === 'stage') && setView(v)).catch(() => {});
  }, []);
  const chooseView = useCallback((v: View_) => {
    setView(v);
    AsyncStorage.setItem(VIEW_KEY, v).catch(() => {});
  }, []);

  // Trace outlines for photos that don't have one yet (free AI, one at a time in the background).
  useEffect(() => {
    if (canEdit && closet.items.length) queueCutouts(closet.items);
  }, [canEdit, closet.items]);
  const { used, reload } = useUsedItemIds();

  useFocusEffect(
    useCallback(() => {
      reload().catch(() => {});
    }, [reload]),
  );

  const declutterCount = useMemo(
    () => declutterSuggestions(closet.all, used, today()).length + closet.all.filter((i) => i.status !== 'active').length,
    [closet.all, used],
  );

  // Things you don't need every day live in the menu (top right): whose closet, add many, import, declutter, settings.
  const [menuOpen, setMenuOpen] = useState(false);
  const navigation = useNavigation();
  const title = viewing && !viewing.isMe ? `${viewing.name}'s closet` : 'Closet';
  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: title,
      headerRight: () => (
        <View style={styles.headerRight}>
          <View style={styles.segment} accessibilityRole="tablist">
            {(['stage', 'grid'] as View_[]).map((v) => (
              <Pressable
                key={v}
                onPress={() => chooseView(v)}
                style={[styles.segBtn, view === v && styles.segOn]}
                accessibilityRole="tab"
                accessibilityState={{ selected: view === v }}
              >
                <Text style={[styles.segText, view === v && styles.segTextOn]}>{v === 'stage' ? 'Stage' : 'Grid'}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            onPress={() => setMenuOpen(true)}
            style={{ marginRight: 16, padding: 6 }}
            hitSlop={10}
            accessibilityLabel="Closet menu"
            accessibilityRole="button"
          >
            <Icon name="menu" color={C.ink} size={24} />
          </Pressable>
        </View>
      ),
    });
  }, [navigation, title, view, chooseView]);

  const menu: MenuSection[] = [
    {
      title: 'Whose closet',
      items:
        viewable.length > 1
          ? viewable.map((p) => ({
              label: p.isMe ? 'My closet' : `${p.name}'s closet`,
              emoji: '👤',
              note: p.canEdit ? undefined : 'View only',
              selected: p.id === viewingId,
              onPress: () => setActive(p.id),
            }))
          : [],
    },
    {
      title: 'Tools',
      items: canEdit
        ? [
            { label: 'Add a piece', emoji: '➕', onPress: () => router.push('/item/new') },
            { label: 'Add many', emoji: '📷', onPress: () => router.push('/item/bulk') },
            { label: 'Import order', emoji: '🧾', onPress: () => router.push('/import') },
            { label: 'Declutter', emoji: '🧺', note: declutterCount ? String(declutterCount) : undefined, onPress: () => router.push('/declutter') },
          ]
        : [],
    },
    { items: [{ label: 'Settings', emoji: '⚙️', onPress: () => router.push('/settings') }] },
  ];

  const toolbar = canEdit ? undefined : (
    <Text style={styles.viewOnly}>👀  View only — {viewing?.name} shared this closet with you.</Text>
  );

  return (
    <View style={styles.container}>
      {closet.error && !closet.all.length ? (
        <View style={styles.container}>
          <Empty title="Couldn't load your closet" note={closet.error} />
          <Pressable onPress={closet.refresh} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : view === 'stage' && viewingId && closet.items.length > 0 ? (
        <View style={styles.container}>
          {toolbar && <View style={styles.viewOnlyStage}>{toolbar}</View>}
          <StageView items={closet.items} ownerId={viewingId} canEdit={canEdit} saveOwnerId={canEdit ? viewingId : (me ?? null)} />
        </View>
      ) : (
        <ClosetBrowser
          items={closet.items}
          loading={closet.loading}
          onRefresh={() => {
            closet.refresh();
            reload().catch(() => {});
          }}
          onPressItem={(item) => router.push(`/item/${item.id}`)}
          header={toolbar}
          typeChips={false}
        />
      )}
      {/* The Stage has its own Add buttons and the menu; the floating + would cover its controls. */}
      {canEdit && view === 'grid' && <Fab onPress={() => router.push('/item/new')} />}
      <MenuSheet visible={menuOpen} onClose={() => setMenuOpen(false)} sections={menu} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  retry: { alignSelf: 'center', marginBottom: 48 },
  retryText: { fontFamily: F.semibold },
  viewOnly: { color: C.muted, paddingHorizontal: 4, paddingBottom: 6 },
  viewOnlyStage: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 0 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  segment: { flexDirection: 'row', padding: 3, borderRadius: R.pill, backgroundColor: C.surface },
  segBtn: { minHeight: 32, paddingHorizontal: 12, borderRadius: R.pill, justifyContent: 'center' },
  segOn: { backgroundColor: C.ink },
  segText: { fontFamily: F.semibold, fontSize: 13, color: C.ink },
  segTextOn: { color: C.white },
});
