import { errorText } from '@/lib/errors';
import { Image } from 'expo-image';
import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { applySuggestion, emptyItemForm, fieldsFromForm } from '@/components/ItemForm';
import { Banner, Button } from '@/components/ui';
import { AI_CALL_SPACING_MS, BULK_MAX_PHOTOS } from '@/config';
import { suggestTags, withRetry } from '@/lib/ai';
import { usePeople } from '@/lib/people';
import { loadCloset, refreshCloset } from '@/lib/closet';
import { buildDupIndex, findSimilar, mergeFields, type DupIndex } from '@/lib/dedupe';
import { createItem, deleteItem, getItem, mergeIntoItem, type Item, type ItemFields } from '@/lib/items';
import { Alert } from '@/lib/alert';
import { deletePhoto, pickMany, prepare, uploadPhoto, type PixelCrop, type RawPhoto } from '@/lib/photos';
import { useCropper } from '@/components/CropModal';
import { page } from '@/lib/layout';
import { C, F } from '@/theme';

type Status = 'waiting' | 'working' | 'done' | 'no-tags' | 'failed';
type Row = {
  key: string;
  raw: RawPhoto;
  /** Set on the review step to trim the background. */
  crop?: PixelCrop;
  status: Status;
  itemId?: string;
  name?: string;
  error?: string;
  /** A similar item that was already in the closet, until you choose. */
  similar?: Item;
  fields?: ItemFields;
  photoKey?: string;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Pick many photos, crop any that need it, then each is compressed, tagged by AI and saved automatically.
 * Items whose AI tagging failed are still saved and can be filled in later.
 */
export default function BulkAdd() {
  const { active } = usePeople();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [running, setRunning] = useState(false);
  const [reviewing, setReviewing] = useState(false); // picked, waiting for crops + "Add"
  const { crop, cropper } = useCropper();
  const stop = useRef(false);
  // Browsers only open the photo picker after a tap, so the website waits for one.
  const autoOpen = Platform.OS !== 'web';
  const [picking, setPicking] = useState(autoOpen);

  const patch = (key: string, p: Partial<Row>) =>
    setRows((rs) => rs?.map((r) => (r.key === key ? { ...r, ...p } : r)) ?? rs);

  async function choose() {
    setPicking(true);
    let picked: RawPhoto[] = [];
    try {
      picked = await pickMany(BULK_MAX_PHOTOS);
    } finally {
      setPicking(false);
    }
    if (!picked.length) {
      if (!rows && autoOpen) router.back();
      return;
    }
    const list = picked.map((raw, n) => ({ key: `${Date.now()}-${n}`, raw, status: 'waiting' as Status }));
    setRows(list);
    setReviewing(true);
  }

  async function cropRow(r: Row) {
    const box = await crop(r.raw);
    if (box !== undefined) patch(r.key, { crop: box ?? undefined });
  }

  function start() {
    if (!rows) return;
    setReviewing(false);
    run(rows);
  }

  async function run(list: Row[]) {
    if (!active) return;
    const owner = active.id;
    stop.current = false;
    setRunning(true);
    let lastAi = 0;
    // Duplicate check runs on the closet in memory; built once per run.
    let index: DupIndex | null = null;
    try {
      index = buildDupIndex(await loadCloset(owner));
    } catch {
      index = null;
    }
    for (const row of list) {
      if (stop.current) break;
      patch(row.key, { status: 'working' });
      let key: string | null = null;
      try {
        const photo = await prepare(row.raw, { crop: row.crop });
        // Space out AI calls to stay inside the free tier's per-minute limit.
        const wait = lastAi + AI_CALL_SPACING_MS - Date.now();
        if (wait > 0) await sleep(wait);
        lastAi = Date.now();
        let values = emptyItemForm;
        let tagged = true;
        try {
          values = applySuggestion(emptyItemForm, await withRetry(() => suggestTags(photo)));
        } catch {
          tagged = false;
        }
        key = await uploadPhoto(owner, photo);
        const fields = fieldsFromForm(values);
        const itemId = await createItem({ ...fields, photo_key: key, source: 'bulk', owner_id: owner });
        const similar = index && tagged ? findSimilar(index, fields)[0]?.item : undefined;
        patch(row.key, { status: tagged ? 'done' : 'no-tags', itemId, name: values.name || undefined, similar, fields, photoKey: key });
      } catch (e) {
        if (key) await deletePhoto(key).catch(() => {});
        patch(row.key, { status: 'failed', error: errorText(e) });
      }
    }
    setRunning(false);
    refreshCloset(owner);
  }

  // Fold the new copy into the existing item: its photo and details move over, the new copy is removed.
  async function updateExisting(r: Row) {
    if (!r.similar || !r.itemId || !r.fields) return;
    try {
      const existing = await getItem(r.similar.id);
      const { oldPhotoKey } = await mergeIntoItem(existing, mergeFields(existing, r.fields), r.photoKey ?? null);
      await deleteItem(r.itemId);
      if (oldPhotoKey) await deletePhoto(oldPhotoKey).catch(() => {});
      patch(r.key, { similar: undefined, itemId: existing.id, name: `Updated: ${existing.name || r.name || 'item'}` });
      refreshCloset(existing.owner_id);
    } catch (e) {
      Alert.alert('Could not update', errorText(e));
    }
  }

  useEffect(() => {
    if (autoOpen) choose();
    return () => {
      stop.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const counts = (rows ?? []).reduce<Record<Status, number>>(
    (c, r) => ({ ...c, [r.status]: c[r.status] + 1 }),
    { waiting: 0, working: 0, done: 0, 'no-tags': 0, failed: 0 },
  );
  const finished = counts.done + counts['no-tags'] + counts.failed;
  const failed = (rows ?? []).filter((r) => r.status === 'failed');
  const similarCount = (rows ?? []).filter((r) => r.similar).length;

  return (
    <>
      <Stack.Screen options={{ title: active && !active.isMe ? `Add many for ${active.name}` : 'Add many', gestureEnabled: !running }} />
      {!rows ? (
        <View style={[styles.center, styles.start]}>
          {picking ? (
            <ActivityIndicator />
          ) : (
            <>
              <Text style={styles.startTitle}>Add lots of clothes at once</Text>
              <Text style={styles.startNote}>
                Pick up to {BULK_MAX_PHOTOS} photos. Each one gets tagged and saved for you.
              </Text>
              <View style={styles.row}>
                <Button title="Choose photos" onPress={choose} />
              </View>
            </>
          )}
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.key}
          contentContainerStyle={[styles.list, page]}
          ListHeaderComponent={
            <View style={{ gap: 10, marginBottom: 8 }}>
              {reviewing ? (
                <Banner>
                  <Text style={{ flexShrink: 1 }}>
                    Tap a photo to crop out extra background, then add them. Cropped photos tag better too.
                  </Text>
                </Banner>
              ) : running ? (
                <Banner>
                  <ActivityIndicator size="small" />
                  <Text style={{ flexShrink: 1 }}>
                    Adding {finished + 1} of {rows.length}… Keep this screen open. About 7 seconds per photo.
                  </Text>
                </Banner>
              ) : (
                <Banner tone={counts.failed ? 'warn' : 'info'}>
                  <Text style={{ flexShrink: 1 }}>
                    Added {counts.done + counts['no-tags']} of {rows.length}.
                    {counts['no-tags'] ? ` ${counts['no-tags']} need details (AI couldn't read them).` : ''}
                    {similarCount ? ` ${similarCount} look like clothes you already have — choose below.` : ''}
                    {counts.failed ? ` ${counts.failed} failed.` : ''}
                    {counts.waiting ? ` ${counts.waiting} not started.` : ''}
                  </Text>
                </Banner>
              )}
              <View style={styles.row}>
                {reviewing ? (
                  <>
                    <Button title="Choose again" variant="secondary" onPress={choose} />
                    <Button title={`Add ${rows.length} item${rows.length === 1 ? '' : 's'}`} onPress={start} />
                  </>
                ) : running ? (
                  <Button title="Stop after this one" variant="secondary" onPress={() => (stop.current = true)} />
                ) : (
                  <>
                    {(failed.length > 0 || counts.waiting > 0) && (
                      <Button
                        title="Retry the rest"
                        variant="secondary"
                        onPress={() => run((rows ?? []).filter((r) => r.status === 'failed' || r.status === 'waiting'))}
                      />
                    )}
                    <Button title="Add more" variant="secondary" onPress={choose} />
                    <Button title="Done" onPress={() => router.back()} />
                  </>
                )}
              </View>
            </View>
          }
          renderItem={({ item: r }) => (
            <Pressable
              style={styles.item}
              disabled={reviewing ? false : !r.itemId || running}
              onPress={() => (reviewing ? cropRow(r) : r.itemId && router.push(`/item/${r.itemId}`))}
            >
              <Image source={{ uri: r.raw.uri }} style={styles.thumb} contentFit="cover" />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {reviewing
                    ? `Photo ${rows.indexOf(r) + 1}`
                    : r.name || (r.status === 'waiting' ? 'Waiting' : r.status === 'working' ? 'Reading…' : 'Untitled item')}
                </Text>
                <Text style={[styles.status, r.status === 'failed' && styles.bad]} numberOfLines={2}>
                  {reviewing
                    ? r.crop
                      ? 'Cropped · tap to change'
                      : 'Tap to crop'
                    : r.status === 'done'
                    ? 'Saved · tap to check'
                    : r.status === 'no-tags'
                      ? 'Saved without details · tap to fill in'
                      : r.status === 'failed'
                        ? `Not saved: ${r.error}`
                        : r.status === 'working'
                          ? 'Compressing, tagging, uploading'
                          : ''}
                </Text>
              </View>
              {r.similar && !running ? (
                <View style={styles.dup}>
                  <Text style={styles.dupText} numberOfLines={1}>
                    Like your {r.similar.name || 'item'}
                  </Text>
                  <View style={styles.row}>
                    <Text style={styles.link} onPress={() => updateExisting(r)}>
                      Update it
                    </Text>
                    <Text style={styles.link} onPress={() => patch(r.key, { similar: undefined })}>
                      Keep both
                    </Text>
                  </View>
                </View>
              ) : null}
              {reviewing && <Text style={styles.link}>{r.crop ? 'Recrop' : 'Crop'}</Text>}
              {r.status === 'working' && <ActivityIndicator size="small" />}
              {(r.status === 'done' || r.status === 'no-tags') && !r.similar && <Text style={styles.tick}>✓</Text>}
            </Pressable>
          )}
        />
      )}
      {cropper}
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  start: { padding: 24, gap: 12 },
  startTitle: { fontSize: 22, fontFamily: F.display, textAlign: 'center' },
  startNote: { color: C.muted, textAlign: 'center', maxWidth: 360 },
  list: { padding: 12, gap: 8, paddingBottom: 48 },
  row: { flexDirection: 'row', gap: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 56, height: 56, borderRadius: 8, backgroundColor: C.surface },
  name: { fontSize: 16, fontFamily: F.semibold },
  status: { color: C.muted, fontSize: 13 },
  bad: { color: C.danger },
  dup: { alignItems: 'flex-end', gap: 2, maxWidth: 170 },
  dupText: { color: C.muted, fontSize: 12 },
  link: { color: C.accentText, fontFamily: F.semibold, fontSize: 13 },
  tick: { color: C.accentText, fontSize: 18, fontFamily: F.display },
});
