import { errorText } from '@/lib/errors';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { Button } from '@/components/ui';
import { APP_NAME } from '@/config';
import { clearCloset } from '@/lib/closet';
import { page } from '@/lib/layout';
import { clearPeople, setAccess, stepDown, usePeople, type Access } from '@/lib/people';

const LEVELS: { id: Access | 'none'; label: string }[] = [
  { id: 'none', label: 'Off' },
  { id: 'view', label: 'View' },
  { id: 'edit', label: 'Edit' },
];
import { supabase } from '@/lib/supabase';
import { C, F, R } from '@/theme';

export default function Settings() {
  const { me, viewable, profiles, grants, nameOf } = usePeople();
  const [busy, setBusy] = useState<string | null>(null);
  const others = profiles.filter((p) => p.id !== me);
  const sharedWithMe = viewable.filter((p) => !p.isMe);

  async function change(id: string, access: Access | 'none') {
    if (!me || (grants[id] ?? 'none') === access) return;
    setBusy(id);
    try {
      await setAccess(me, id, access);
    } catch (e) {
      Alert.alert('Could not update', errorText(e));
    } finally {
      setBusy(null);
    }
  }

  function leave(ownerId: string) {
    if (!me) return;
    Alert.alert(`Remove ${nameOf(ownerId)}'s closet?`, 'They can give you access again later.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Stop',
        style: 'destructive',
        onPress: () => stepDown(me, ownerId).catch((e) => Alert.alert('Could not update', String(e?.message ?? e))),
      },
    ]);
  }

  async function signOut() {
    clearCloset();
    clearPeople();
    await supabase.auth.signOut();
  }

  return (
    <ScrollView contentContainerStyle={[styles.container, page]}>
      <Text style={styles.h}>Share my closet</Text>
      <Text style={styles.note}>
        View: they can browse your clothes and outfits. Edit: they can also add, change and delete them, plan your
        trip outfits and declutter for you.
      </Text>
      {others.length ? (
        others.map((p) => {
          const current = grants[p.id] ?? 'none';
          return (
            <View key={p.id} style={styles.row}>
              <Text style={styles.name}>{p.display_name || 'Partner'}</Text>
              <View style={[styles.seg, busy === p.id && { opacity: 0.5 }]}>
                {LEVELS.map((l) => {
                  const on = l.id === current;
                  return (
                    <Pressable
                      key={l.id}
                      disabled={busy === p.id}
                      onPress={() => change(p.id, l.id)}
                      style={[styles.segBtn, on && styles.segOn]}
                    >
                      <Text style={[styles.segText, on && styles.segTextOn]}>{l.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })
      ) : (
        <Text style={styles.note}>No one else has an account yet.</Text>
      )}

      <Text style={[styles.h, { marginTop: 24 }]}>Closets shared with me</Text>
      {sharedWithMe.length ? (
        sharedWithMe.map((p) => (
          <View key={p.id} style={styles.row}>
            <View>
              <Text style={styles.name}>{p.name}</Text>
              <Text style={styles.note}>{p.canEdit ? 'Can edit' : 'View only'}</Text>
            </View>
            <Text style={styles.link} onPress={() => leave(p.id)}>
              Remove
            </Text>
          </View>
        ))
      ) : (
        <Text style={styles.note}>None yet. Someone can share theirs from their own Settings.</Text>
      )}

      <View style={{ marginTop: 40, flexDirection: 'row' }}>
        <Button title="Sign out" variant="secondary" onPress={signOut} />
      </View>
      <Text style={[styles.note, { textAlign: 'center', marginTop: 16 }]}>
        {APP_NAME} · signed in as {profiles.find((p) => p.id === me)?.display_name ?? 'you'}
      </Text>
      <Text style={[styles.link, { textAlign: 'center' }]} onPress={() => router.back()}>
        Done
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10, paddingBottom: 48 },
  h: { fontSize: 18, fontFamily: F.display },
  note: { color: C.muted },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  name: { fontSize: 16 },
  seg: { flexDirection: 'row', borderWidth: 1.5, borderColor: C.borderStrong, borderRadius: R.pill, overflow: 'hidden' },
  segBtn: { paddingHorizontal: 14, minHeight: 34, justifyContent: 'center' },
  segOn: { backgroundColor: C.ink },
  segText: { fontFamily: F.semibold, color: C.accentText },
  segTextOn: { color: C.white },
  link: { color: C.accentText, fontFamily: F.semibold, padding: 4 },
});
