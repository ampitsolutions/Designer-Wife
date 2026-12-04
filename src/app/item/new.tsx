import { errorText } from '@/lib/errors';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';
import {
  applySuggestion,
  emptyItemForm,
  fieldsFromForm,
  ItemForm,
  type ItemFormValues,
} from '@/components/ItemForm';
import { DuplicatePrompt } from '@/components/DuplicatePrompt';
import { Button } from '@/components/ui';
import { suggestTags } from '@/lib/ai';
import { loadCloset, refreshCloset } from '@/lib/closet';
import { buildDupIndex, findSimilar, mergeFields, type DupMatch } from '@/lib/dedupe';
import { createItem, mergeIntoItem } from '@/lib/items';
import { usePeople } from '@/lib/people';
import { Stack } from 'expo-router';
import { deletePhoto, pickRaw, prepare, uploadPhoto, type PreparedPhoto, type RawPhoto } from '@/lib/photos';
import { useCropper } from '@/components/CropModal';
import { page, PHOTO_MAX_SIZE } from '@/lib/layout';
import { C, R } from '@/theme';

type AiState = 'idle' | 'working' | 'done' | 'failed';

export default function NewItem() {
  const { active } = usePeople();
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [original, setOriginal] = useState<RawPhoto | null>(null); // kept so the crop can be redone
  const [values, setValues] = useState<ItemFormValues>(emptyItemForm);
  const [ai, setAi] = useState<AiState>('idle');
  const [saving, setSaving] = useState(false);
  const [dupes, setDupes] = useState<DupMatch[] | null>(null);
  const run = useRef(0); // ignore results for a photo that was since replaced
  const { crop, cropper } = useCropper();

  async function autoTag(p: PreparedPhoto) {
    const id = ++run.current;
    setAi('working');
    try {
      const s = await suggestTags(p);
      if (id !== run.current) return;
      setValues((v) => applySuggestion(v, s));
      setAi('done');
    } catch (e) {
      if (id !== run.current) return;
      console.warn('Auto-tag failed', e);
      setAi('failed');
    }
  }

  async function choose(source: 'camera' | 'library') {
    try {
      const raw = await pickRaw(source);
      if (raw) await cropAndUse(raw);
    } catch (e) {
      Alert.alert('Could not use photo', errorText(e));
    }
  }

  // Crop (to trim the background) before the photo is tagged and uploaded.
  async function cropAndUse(raw: RawPhoto) {
    const box = await crop(raw);
    if (box === undefined) return;
    try {
      const picked = await prepare(raw, { crop: box ?? undefined });
      setPhoto(picked);
      if (raw === original) return; // re-crop of the same photo: keep the details
      setOriginal(raw);
      setValues(emptyItemForm); // new photo, fresh suggestions
      autoTag(picked);
    } catch (e) {
      Alert.alert('Could not use photo', errorText(e));
    }
  }

  // Check the closet (already in memory) for something similar before saving.
  async function save() {
    if (!photo || !active) return;
    setSaving(true);
    try {
      const fields = fieldsFromForm(values);
      const matches = findSimilar(buildDupIndex(await loadCloset(active.id)), fields);
      if (matches.length) {
        setSaving(false);
        return setDupes(matches); // ask first
      }
    } catch {
      // If the check fails, just save.
    }
    await saveNew();
  }

  async function saveNew() {
    if (!photo || !active) return;
    setSaving(true);
    let key: string | null = null;
    try {
      key = await uploadPhoto(active.id, photo);
      await createItem({ ...fieldsFromForm(values), photo_key: key, owner_id: active.id });
      refreshCloset(active.id);
      setDupes(null);
      router.back();
    } catch (e) {
      if (key) await deletePhoto(key); // don't leave an orphaned photo
      Alert.alert('Could not save', errorText(e));
      setSaving(false);
    }
  }

  async function updateExisting({ item }: DupMatch) {
    if (!photo || !active) return;
    setSaving(true);
    let key: string | null = null;
    try {
      key = await uploadPhoto(active.id, photo);
      const { oldPhotoKey } = await mergeIntoItem(item, mergeFields(item, fieldsFromForm(values)), key);
      if (oldPhotoKey) await deletePhoto(oldPhotoKey).catch(() => {});
      refreshCloset(active.id);
      setDupes(null);
      router.replace(`/item/${item.id}`);
    } catch (e) {
      if (key) await deletePhoto(key).catch(() => {});
      Alert.alert('Could not update', errorText(e));
      setSaving(false);
    }
  }

  function cancelDupes() {
    setDupes(null);
    setSaving(false);
  }

  return (
    <ScrollView contentContainerStyle={[styles.container, page]} keyboardShouldPersistTaps="handled">
      {active && !active.isMe && <Stack.Screen options={{ title: `New item for ${active.name}` }} />}
      {photo ? (
        <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="contain" />
      ) : (
        <View style={[styles.photo, styles.empty]}>
          <Text style={styles.emptyText}>Add a photo of the item</Text>
        </View>
      )}
      <View style={styles.row}>
        <Button title="Camera" variant="secondary" onPress={() => choose('camera')} />
        <Button title="Library" variant="secondary" onPress={() => choose('library')} />
        {original && <Button title="Crop" variant="soft" onPress={() => cropAndUse(original)} />}
      </View>

      {ai === 'working' && (
        <View style={styles.banner}>
          <ActivityIndicator size="small" />
          <Text style={styles.bannerText}>Reading the photo… you can start typing.</Text>
        </View>
      )}
      {ai === 'done' && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>Filled in from the photo. Edit or add anything.</Text>
        </View>
      )}
      {ai === 'failed' && photo && (
        <Pressable style={[styles.banner, styles.bannerWarn]} onPress={() => autoTag(photo)}>
          <Text style={styles.bannerText}>Couldn't read the photo. Tap to try again, or fill in below.</Text>
        </Pressable>
      )}

      <ItemForm values={values} onChange={setValues} />

      <View style={[styles.row, styles.saveRow]}>
        <Button title="Save item" onPress={save} busy={saving} disabled={!photo} />
      </View>
      {cropper}
      <DuplicatePrompt matches={dupes} onKeepBoth={saveNew} onUpdate={updateExisting} onCancel={cancelDupes} busy={saving && !!dupes} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 48 },
  photo: { width: '100%', maxWidth: PHOTO_MAX_SIZE, alignSelf: 'center', aspectRatio: 1, borderRadius: R.md, backgroundColor: C.surface },
  empty: { alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: C.muted },
  row: { flexDirection: 'row', gap: 12 },
  saveRow: { marginTop: 16 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.surface,
    borderRadius: 10,
    padding: 12,
  },
  bannerWarn: { backgroundColor: C.warnBg },
  bannerText: { color: C.ink, flexShrink: 1 },
});
