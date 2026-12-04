import { decode } from 'base64-arraybuffer';
import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Image as RNImage, Platform } from 'react-native';
import { Alert } from '@/lib/alert';
import { PHOTO_JPEG_QUALITY, PHOTO_MAX_WIDTH, PHOTO_URL_TTL, STORAGE_BUCKET } from '@/config';
import { supabase } from './supabase';

export { boxToCrop } from './geometry';
export type { PixelCrop } from './crop';

/** A photo that has already been resized and compressed, ready for AI tagging and upload. */
export type PreparedPhoto = { uri: string; base64: string };

/** A picked photo before processing. */
export type RawPhoto = { uri: string; width: number; height: number };

async function allowed(source: 'camera' | 'library') {
  const perm =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) Alert.alert('Permission needed', `Allow ${source} access in Settings to add photos.`);
  return perm.granted;
}

/** Opens the photo library for several photos. Empty if cancelled. */
export async function pickMany(limit: number): Promise<RawPhoto[]> {
  if (!(await allowed('library'))) return [];
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
    allowsMultipleSelection: true,
    selectionLimit: limit,
    orderedSelection: true,
  });
  if (result.canceled) return [];
  return result.assets.map((a) => ({ uri: a.uri, width: a.width, height: a.height }));
}

/**
 * Resizes to maxWidth and compresses to JPEG. Optional crop rectangle is in pixels of the original.
 */
export async function prepare(
  photo: RawPhoto,
  opts: { maxWidth?: number; crop?: { originX: number; originY: number; width: number; height: number } } = {},
): Promise<PreparedPhoto> {
  const maxWidth = opts.maxWidth ?? PHOTO_MAX_WIDTH;
  const ctx = ImageManipulator.manipulate(photo.uri);
  let width = photo.width;
  if (opts.crop) {
    ctx.crop(opts.crop);
    width = opts.crop.width;
  }
  if (width > maxWidth) ctx.resize({ width: maxWidth });
  const image = await ctx.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: PHOTO_JPEG_QUALITY, base64: true });
  if (!saved.base64) throw new Error('Could not process photo');
  return { uri: saved.uri, base64: saved.base64 };
}

/** Opens the camera or photo library and returns the original photo (not yet compressed). Null if cancelled. */
export async function pickRaw(source: 'camera' | 'library'): Promise<RawPhoto | null> {
  if (!(await allowed(source))) return null;
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;
  const a = result.assets[0];
  return { uri: a.uri, width: a.width, height: a.height };
}

/**
 * Loads a photo that is already uploaded (signed URL) so it can be cropped again.
 * Phones download it to the cache first; the website reads it straight from the URL.
 */
export async function rawFromUrl(url: string): Promise<RawPhoto> {
  let uri = url;
  if (Platform.OS !== 'web') {
    const file = await File.downloadFileAsync(url, new File(Paths.cache, `recrop-${Crypto.randomUUID()}.jpg`));
    uri = file.uri;
  }
  // Callback form: the website's Image.getSize doesn't return a promise.
  const { width, height } = await new Promise<{ width: number; height: number }>((resolve, reject) =>
    RNImage.getSize(uri, (w, h) => resolve({ width: w, height: h }), reject),
  );
  return { uri, width, height };
}

/** Uploads a prepared photo into the user's own folder. Returns the storage key. */
export async function uploadPhoto(userId: string, photo: PreparedPhoto): Promise<string> {
  const key = `${userId}/${Crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(key, decode(photo.base64), { contentType: 'image/jpeg' });
  if (error) throw error;
  return key;
}

export async function deletePhoto(key: string) {
  await supabase.storage.from(STORAGE_BUCKET).remove([key]);
}

/** Returns a map of storage key → temporary URL, in one request. */
export async function photoUrls(keys: string[]): Promise<Record<string, string>> {
  if (keys.length === 0) return {};
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrls(keys, PHOTO_URL_TTL);
  if (error) throw error;
  const map: Record<string, string> = {};
  for (const row of data) if (row.path && row.signedUrl) map[row.path] = row.signedUrl;
  return map;
}
