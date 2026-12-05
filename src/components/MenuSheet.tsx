import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PAGE_MAX_WIDTH } from '@/lib/layout';
import { C, F, R, S, T } from '@/theme';
import { Icon } from './Icon';

export type MenuItem = {
  label: string;
  /** Small text on the right, e.g. a count or "View only". */
  note?: string;
  emoji?: string;
  selected?: boolean;
  onPress: () => void;
};
export type MenuSection = { title?: string; items: MenuItem[] };

/** Bottom sheet menu for things you don't need every day (switch closet, tools, settings). */
export function MenuSheet({ visible, onClose, sections }: { visible: boolean; onClose: () => void; sections: MenuSection[] }) {
  const insets = useSafeAreaInsets();
  const pick = (item: MenuItem) => {
    onClose();
    item.onPress();
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close menu" />
      <View style={[styles.sheet, { paddingBottom: S.md + insets.bottom }]}>
        <View style={styles.handle} />
        <ScrollView bounces={false}>
          {sections
            .filter((s) => s.items.length)
            .map((section, i) => (
              <View key={section.title ?? i} style={i > 0 && styles.divider}>
                {section.title ? <Text style={styles.sectionTitle}>{section.title}</Text> : null}
                {section.items.map((item) => (
                  <Pressable
                    key={item.label}
                    onPress={() => pick(item)}
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                    accessibilityRole="button"
                  >
                    {item.emoji ? <Text style={styles.emoji}>{item.emoji}</Text> : null}
                    <Text style={[styles.label, item.selected && styles.labelOn]} numberOfLines={1}>
                      {item.label}
                    </Text>
                    {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
                    {item.selected ? <Icon name="check" size={20} color={C.accentText} /> : null}
                  </Pressable>
                ))}
              </View>
            ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.overlay },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '80%',
    width: '100%',
    maxWidth: PAGE_MAX_WIDTH,
    alignSelf: 'center',
    backgroundColor: C.card,
    borderTopLeftRadius: R.lg,
    borderTopRightRadius: R.lg,
    paddingHorizontal: S.sm,
    paddingTop: S.sm,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: R.pill, backgroundColor: C.border, marginBottom: S.sm },
  divider: { borderTopWidth: 1, borderTopColor: C.border, marginTop: S.xs, paddingTop: S.xs },
  sectionTitle: { ...T.overline, paddingHorizontal: S.md, paddingTop: S.sm, paddingBottom: S.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: S.md, borderRadius: R.sm },
  pressed: { backgroundColor: C.surface },
  emoji: { fontSize: 20, width: 28, textAlign: 'center' },
  label: { ...T.body, flex: 1 },
  labelOn: { fontFamily: F.semibold },
  note: { ...T.meta },
});
