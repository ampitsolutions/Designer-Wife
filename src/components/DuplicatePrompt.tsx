import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { DupMatch } from '@/lib/dedupe';
import { ItemThumb } from './ItemThumb';
import { Button } from './ui';
import { C, F, R, T } from '@/theme';

/**
 * "Looks like you already have this" — shown before saving a new item that matches something in the closet.
 * Keep both (add as new), or update one of the existing items with the new photo and details.
 */
export function DuplicatePrompt({
  matches,
  onKeepBoth,
  onUpdate,
  onCancel,
  busy,
}: {
  matches: DupMatch[] | null;
  onKeepBoth: () => void;
  onUpdate: (m: DupMatch) => void;
  onCancel: () => void;
  busy?: boolean;
}) {
  return (
    <Modal visible={!!matches?.length} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Looks like you already have this</Text>
          <Text style={styles.note}>Tap one to update it with the new photo and details, or keep both.</Text>
          <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 8 }}>
            {(matches ?? []).map((m) => (
              <Pressable key={m.item.id} style={styles.match} onPress={() => onUpdate(m)} disabled={busy}>
                <ItemThumb item={m.item} size={56} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={2}>
                    {m.item.name || m.item.type || 'Untitled item'}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {[m.item.colours.join('/'), m.item.brand, `${Math.round(m.score * 100)}% alike`].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Text style={styles.link}>Update</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.row}>
            <Button title="Cancel" variant="secondary" onPress={onCancel} disabled={busy} />
            <Button title="Keep both" onPress={onKeepBoth} busy={busy} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: C.overlay, justifyContent: 'center', padding: 16 },
  sheet: { backgroundColor: C.card, borderRadius: R.lg, padding: 20, gap: 12, width: '100%', maxWidth: 480, alignSelf: 'center' },
  title: { fontSize: 20, fontFamily: F.display },
  note: { color: C.muted },
  match: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: C.border, borderRadius: R.md, padding: 8 },
  name: { ...T.cardTitle, fontSize: 15 },
  meta: { ...T.meta },
  link: { color: C.accentText, fontFamily: F.semibold },
  row: { flexDirection: 'row', gap: 12, marginTop: 4 },
});
