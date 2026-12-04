import { errorText } from '@/lib/errors';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { fieldsFromForm, formFromItem, ItemForm, type ItemFormValues } from '@/components/ItemForm';
import { Banner, Button } from '@/components/ui';
import { refreshCloset } from '@/lib/closet';
import { today } from '@/lib/dates';
import { deleteItem, getItem, setItemPhoto, setItemStatus, updateItem, type Item } from '@/lib/items';
import { deletePhoto, photoUrls, pickRaw, prepare, rawFromUrl, uploadPhoto, type RawPhoto } from '@/lib/photos';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useCropper } from '@/components/CropModal';
import { usePeople } from '@/lib/people';
import { listWear, logWear, unlogWear, wornText, type Wear } from '@/lib/wear';
import { page, PHOTO_MAX_SIZE } from '@/lib/layout';
import { C, F, R } from '@/theme';

export default function EditItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [item, setItem] = useState<Item | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [values, setValues] = useState<ItemFormValues | null>(null);
  const [wear, setWear] = useState<Wear | undefined>();
  const [busy, setBusy] = useState<'save' | 'delete' | 'photo' | 'wear' | null>(null);
  const [confirming, setConfirming] = useState(false);
  const { canManage, nameOf } = usePeople();
  const { crop, cropper } = useCropper();

  const refreshStore = () => item && refreshCloset(item.owner_id);
  const done = () => {
    refreshStore();
    // Opened from a link or after a page reload there is no screen to go back to.
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  useEffect(() => {
    (async () => {
      try {
        const it = await getItem(id);
        setItem(it);
        setValues(formFromItem(it));
        if (it.photo_key) setUrl((await photoUrls([it.photo_key]))[it.photo_key] ?? null);
        setWear((await listWear())[id]);
      } catch (e) {
        Alert.alert('Could not load item', errorText(e));
        router.back();
      }
    })();
  }, [id]);

  async function save() {
    if (!values) return;
    setBusy('save');
    try {
      await updateItem(id, fieldsFromForm(values));
      done();
    } catch (e) {
      Alert.alert('Could not save', errorText(e));
      setBusy(null);
    }
  }

  async function changePhoto(source: 'camera' | 'library' | 'crop') {
    if (!item) return;
    let key: string | null = null;
    try {
      let raw: RawPhoto | null;
      if (source === 'crop') {
        if (!url) return;
        setBusy('photo');
        raw = await rawFromUrl(url).finally(() => setBusy(null));
      } else {
        raw = await pickRaw(source);
      }
      if (!raw) return;
      const box = await crop(raw); // trim the background before upload
      if (box === undefined || (source === 'crop' && box === null)) return; // cancelled, or nothing to cut
      setBusy('photo');
      const photo = await prepare(raw, { crop: box ?? undefined });
      key = await uploadPhoto(item.owner_id, photo);
      await setItemPhoto(item.id, key);
      if (item.photo_key) await deletePhoto(item.photo_key);
      setItem({ ...item, photo_key: key });
      setUrl(photo.uri);
      refreshStore();
    } catch (e) {
      if (key) await deletePhoto(key).catch(() => {});
      Alert.alert('Could not change photo', errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function toggleWornToday() {
    setBusy('wear');
    try {
      if (wear?.last_worn === today()) await unlogWear(id);
      else if (item) await logWear([item]);
      setWear((await listWear())[id]);
    } catch (e) {
      Alert.alert('Could not update', errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function setStatus(status: Item['status']) {
    if (!item) return;
    try {
      await setItemStatus(item.id, status);
      setItem({ ...item, status });
      refreshStore();
    } catch (e) {
      Alert.alert('Could not update', errorText(e));
    }
  }
  const backToCloset = () => setStatus('active');

  async function remove() {
    setBusy('delete');
    try {
      await deleteItem(id);
      if (item?.photo_key) await deletePhoto(item.photo_key).catch(() => {}); // item is gone either way
      setBusy(null);
      done();
    } catch (e) {
      setBusy(null);
      Alert.alert('Could not delete', errorText(e));
    }
  }

  if (!item || !values) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator />
      </View>
    );
  }

  const readOnly = !canManage(item.owner_id);
  const wornToday = wear?.last_worn === today();
  const details = [item.brand, item.size && `Size ${item.size}`, item.retailer, item.purchased_on && `Bought ${item.purchased_on}`]
    .filter(Boolean)
    .join(' · ');

  return (
    <ScrollView contentContainerStyle={[styles.container, page]} keyboardShouldPersistTaps="handled">
      {readOnly && (
        <Banner>
          <Text style={{ flex: 1 }}>From {nameOf(item.owner_id)}'s closet · view only</Text>
        </Banner>
      )}
      {item.status !== 'active' && !readOnly && (
        <Banner tone="warn">
          <Text style={{ flex: 1 }}>Set aside to {item.status}. Hidden from your closet and outfit ideas.</Text>
          <Pressable onPress={backToCloset} hitSlop={8}>
            <Text style={styles.link}>Back to closet</Text>
          </Pressable>
        </Banner>
      )}

      {url ? (
        <Image source={{ uri: url, cacheKey: item.photo_key ?? undefined }} style={styles.photo} contentFit="contain" />
      ) : (
        <View style={[styles.photo, styles.noPhoto]}>
          <Text style={styles.noPhotoText}>No photo yet</Text>
        </View>
      )}
      {!readOnly && (
      <View style={styles.row}>
        <Button
          title="Camera"
          variant="secondary"
          onPress={() => changePhoto('camera')}
          busy={busy === 'photo'}
          disabled={!!busy}
        />
        <Button title="Library" variant="secondary" onPress={() => changePhoto('library')} disabled={!!busy} />
        {url && <Button title="Crop" variant="soft" onPress={() => changePhoto('crop')} disabled={!!busy} />}
      </View>
      )}

      <View style={styles.wearRow}>
        <Text style={styles.wearText}>{wornText(wear)}</Text>
        {!readOnly && (
        <Pressable
          style={[styles.wearBtn, wornToday && styles.wearBtnOn]}
          onPress={toggleWornToday}
          disabled={!!busy}
        >
          <Text style={[styles.wearBtnText, wornToday && styles.wearBtnTextOn]}>
            {wornToday ? '✓ Worn today' : 'Wore it today'}
          </Text>
        </Pressable>
        )}
      </View>
      {details ? <Text style={styles.details}>{details}</Text> : null}

      {readOnly ? (
        <ReadOnlyDetails item={item} />
      ) : (
        <ItemForm values={values} onChange={setValues} />
      )}
      {item.status === 'active' && !readOnly && (
        <View style={styles.asideRow}>
          <Text style={styles.details}>Not wearing it any more?</Text>
          <Pressable onPress={() => setStatus('donate')} hitSlop={6}>
            <Text style={styles.link}>Donate</Text>
          </Pressable>
          <Pressable onPress={() => setStatus('sell')} hitSlop={6}>
            <Text style={styles.link}>Sell</Text>
          </Pressable>
        </View>
      )}
      {!readOnly && (
      <View style={[styles.row, { marginTop: 16 }]}>
        <Button title="Delete" variant="danger" onPress={() => setConfirming(true)} busy={busy === 'delete'} disabled={!!busy} />
        <Button title="Save" onPress={save} busy={busy === 'save'} disabled={!!busy} />
      </View>
      )}
      {/* In-app confirm (not the system dialog) so it behaves the same on phones and the website. */}
      <ConfirmDialog
        visible={confirming || busy === 'delete'}
        title="Delete this item?"
        message="This also removes its photo."
        busy={busy === 'delete'}
        onClose={() => setConfirming(false)}
        buttons={[
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: remove },
        ]}
      />
      {cropper}
    </ScrollView>
  );
}

function ReadOnlyDetails({ item }: { item: Item }) {
  const rows: [string, string | null | undefined][] = [
    ['Name', item.name],
    ['Type', item.type],
    ['Colours', item.colours?.join(', ')],
    ['Formality', item.formality],
    ['Seasons', item.seasons?.join(', ')],
    ['Occasions', item.occasions?.join(', ')],
    ['Notes', item.notes],
  ];
  return (
    <View style={{ gap: 8 }}>
      {rows
        .filter(([, v]) => !!v)
        .map(([k, v]) => (
          <View key={k} style={styles.detailRow}>
            <Text style={styles.details}>{k}</Text>
            <Text style={styles.detailValue}>{v}</Text>
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  detailRow: { flexDirection: 'row', gap: 12, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.border },
  detailValue: { flex: 1, textAlign: 'right' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 16, gap: 12, paddingBottom: 48 },
  photo: { width: '100%', maxWidth: PHOTO_MAX_SIZE, alignSelf: 'center', aspectRatio: 1, borderRadius: R.md, backgroundColor: C.surface },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  noPhotoText: { color: C.muted },
  row: { flexDirection: 'row', gap: 12 },
  link: { color: C.accentText, fontFamily: F.semibold },
  wearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  wearText: { color: C.muted, flex: 1 },
  wearBtn: { borderWidth: 1, borderColor: C.ink, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
  wearBtnOn: { backgroundColor: C.accentText, borderColor: C.accentText },
  wearBtnText: { fontFamily: F.semibold, color: C.ink },
  wearBtnTextOn: { color: C.white },
  details: { color: C.muted },
  asideRow: { flexDirection: 'row', gap: 16, alignItems: 'center', marginTop: 8 },
});
