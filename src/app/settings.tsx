import { errorText } from '@/lib/errors';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { Button } from '@/components/ui';
import { APP_NAME } from '@/config';
import { clearCloset } from '@/lib/closet';
import { page } from '@/lib/layout';
import { clearPeople, setAccess, shareByEmail, stepDown, usePeople, type Access } from '@/lib/people';
import { supabase } from '@/lib/supabase';
import { C, F, R, input } from '@/theme';

const LEVELS: { id: Access; label: string }[] = [
  { id: 'view', label: 'View' },
  { id: 'edit', label: 'Edit' },
];

/** View / Edit pill switch. */
function LevelSwitch({ value, onChange, disabled }: { value: Access; onChange: (a: Access) => void; disabled?: boolean }) {
  return (
    <View style={[styles.seg, disabled && { opacity: 0.5 }]}>
      {LEVELS.map((l) => {
        const on = l.id === value;
        return (
          <Pressable key={l.id} disabled={disabled} onPress={() => onChange(l.id)} style={[styles.segBtn, on && styles.segOn]}>
            <Text style={[styles.segText, on && styles.segTextOn]}>{l.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function Settings() {
  const { me, viewable, profiles, grants, nameOf } = usePeople();
  const [busy, setBusy] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [level, setLevel] = useState<Access>('view');
  const [sharing, setSharing] = useState(false);
  // Only people I've chosen to share with — never a list of every user.
  const sharedByMe = Object.keys(grants);
  const sharedWithMe = viewable.filter((p) => !p.isMe);

  async function share() {
    if (!me || !email.trim()) return;
    setSharing(true);
    try {
      const who = await shareByEmail(me, email, level);
      setEmail('');
      Alert.alert('Shared', `${who || 'They'} can now ${level === 'edit' ? 'see and edit' : 'see'} your closet.`);
    } catch (e) {
      Alert.alert('Could not share', errorText(e));
    } finally {
      setSharing(false);
    }
  }

  function stopSharing(id: string) {
    Alert.alert(`Stop sharing with ${nameOf(id)}?`, 'They won\'t see your closet any more. You can share again anytime.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Stop sharing', style: 'destructive', onPress: () => change(id, 'none') },
    ]);
  }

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
        Your closet is private. Only people you add here can see it. View: they can browse your clothes and outfits.
        Edit: they can also add, change and delete them, plan your trip outfits and declutter for you.
      </Text>
      <TextInput
        style={styles.input}
        placeholder="Their email (the one they sign in with)"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        inputMode="email"
        onSubmitEditing={share}
      />
      <View style={styles.addRow}>
        <LevelSwitch value={level} onChange={setLevel} disabled={sharing} />
        <Button title="Share" onPress={share} busy={sharing} disabled={!email.trim()} />
      </View>

      {sharedByMe.length ? (
        sharedByMe.map((id) => (
          <View key={id} style={styles.row}>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.name}>{nameOf(id)}</Text>
              <Text style={styles.link} onPress={() => stopSharing(id)}>
                Stop sharing
              </Text>
            </View>
            <LevelSwitch value={grants[id]} onChange={(a) => change(id, a)} disabled={busy === id} />
          </View>
        ))
      ) : (
        <Text style={styles.note}>You haven't shared your closet with anyone.</Text>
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
        <Text style={styles.note}>None yet. Someone can add your email in their own Settings.</Text>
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
  link: { color: C.accentText, fontFamily: F.semibold, paddingVertical: 4 },
  input: { ...input },
  addRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8 },
});
