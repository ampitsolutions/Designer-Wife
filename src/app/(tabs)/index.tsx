import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ClosetBrowser } from '@/components/ClosetBrowser';
import { Icon } from '@/components/Icon';
import { MenuSheet, type MenuSection } from '@/components/MenuSheet';
import { Empty, Fab } from '@/components/ui';
import { useCloset } from '@/lib/closet';
import { today } from '@/lib/dates';
import { declutterSuggestions } from '@/lib/declutter';
import { usePeople } from '@/lib/people';
import { useUsedItemIds } from '@/lib/outfits';
import { C, F } from '@/theme';

export default function ClosetScreen() {
  const { viewable, viewing, viewingId, setActive } = usePeople();
  const closet = useCloset(viewingId);
  const canEdit = !!viewing?.canEdit;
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
        <Pressable
          onPress={() => setMenuOpen(true)}
          style={{ marginRight: 16, padding: 6 }}
          hitSlop={10}
          accessibilityLabel="Closet menu"
          accessibilityRole="button"
        >
          <Icon name="menu" color={C.ink} size={24} />
        </Pressable>
      ),
    });
  }, [navigation, title]);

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
      {canEdit && <Fab onPress={() => router.push('/item/new')} />}
      <MenuSheet visible={menuOpen} onClose={() => setMenuOpen(false)} sections={menu} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  retry: { alignSelf: 'center', marginBottom: 48 },
  retryText: { fontFamily: F.semibold },
  viewOnly: { color: C.muted, paddingHorizontal: 4, paddingBottom: 6 },
});
