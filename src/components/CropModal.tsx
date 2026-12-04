import { Image } from 'expo-image';
import { useCallback, useRef, useState } from 'react';
import { Modal, PanResponder, Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CROP_HANDLE_SLOP, CROP_MIN_SIZE } from '@/config';
import { dragRect, fitRect, hitTest, isWhole, toPixelCrop, type DragMode, type PixelCrop, type Rect } from '@/lib/crop';
import type { RawPhoto } from '@/lib/photos';
import { C, F, R, T } from '@/theme';
import { Button } from './ui';

/** Crop result: a pixel crop, null = use the whole photo, undefined = cancelled. */
export type CropResult = PixelCrop | null | undefined;

// Stops the browser scrolling/zooming the page while dragging the box.
const noTouchScroll = (Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none' } : {}) as unknown as ViewStyle;

/**
 * Full-screen crop step shown after picking a photo: drag the corners or edges to cut out background,
 * drag inside the box to move it. Pure React Native, so it works in Expo Go and on the website.
 */
export function CropModal({ photo, onDone }: { photo: RawPhoto | null; onDone: (r: CropResult) => void }) {
  return (
    <Modal visible={!!photo} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => onDone(undefined)}>
      {photo && <CropBody key={photo.uri} photo={photo} onDone={onDone} />}
    </Modal>
  );
}

/**
 * Lets a screen ask for a crop and await the answer:
 *   const { crop, cropper } = useCropper();  …  const c = await crop(raw);  …  render {cropper}
 * The modal is rendered inside the calling screen (works over native modal screens too).
 */
export function useCropper() {
  const [req, setReq] = useState<{ photo: RawPhoto; resolve: (r: CropResult) => void } | null>(null);
  const crop = useCallback((photo: RawPhoto) => new Promise<CropResult>((resolve) => setReq({ photo, resolve })), []);
  const cropper = (
    <CropModal
      photo={req?.photo ?? null}
      onDone={(r) => {
        req?.resolve(r);
        setReq(null);
      }}
    />
  );
  return { crop, cropper };
}

function CropBody({ photo, onDone }: { photo: RawPhoto; onDone: (r: CropResult) => void }) {
  const [image, setImage] = useState<Rect | null>(null); // where the photo sits on screen
  const [box, setBox] = useState<Rect | null>(null); // the crop box, in the same coordinates
  const live = useRef({ image, box });
  live.current = { image, box };
  const drag = useRef<{ mode: DragMode; start: Rect } | null>(null);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { box: b } = live.current;
        const mode = b && hitTest(b, e.nativeEvent.locationX, e.nativeEvent.locationY, CROP_HANDLE_SLOP);
        drag.current = b && mode ? { mode, start: b } : null;
      },
      onPanResponderMove: (_e, g) => {
        const d = drag.current;
        const img = live.current.image;
        if (d && img) setBox(dragRect(d.start, d.mode, g.dx, g.dy, img, CROP_MIN_SIZE));
      },
      onPanResponderRelease: () => (drag.current = null),
      onPanResponderTerminate: () => (drag.current = null),
    }),
  ).current;

  function layout(w: number, h: number) {
    const fit = fitRect(photo.width, photo.height, w, h);
    setImage(fit);
    setBox(fit);
  }

  function use() {
    if (!image || !box || isWhole(box, image)) return onDone(null);
    onDone(toPixelCrop(box, image, photo.width, photo.height));
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.head}>
        <Text style={T.cardTitle}>Crop photo</Text>
        <Text style={styles.hint}>Drag the corners in close so only the item is left.</Text>
      </View>
      <View
        style={[styles.frame, noTouchScroll]}
        onLayout={(e) => layout(e.nativeEvent.layout.width, e.nativeEvent.layout.height)}
        {...pan.panHandlers}
      >
        {image && box && (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Image source={{ uri: photo.uri }} style={[styles.abs, { left: image.x, top: image.y, width: image.w, height: image.h }]} contentFit="fill" />
            {/* Dim everything outside the box */}
            <View style={[styles.shade, { left: image.x, top: image.y, width: image.w, height: box.y - image.y }]} />
            <View style={[styles.shade, { left: image.x, top: box.y + box.h, width: image.w, height: image.y + image.h - box.y - box.h }]} />
            <View style={[styles.shade, { left: image.x, top: box.y, width: box.x - image.x, height: box.h }]} />
            <View style={[styles.shade, { left: box.x + box.w, top: box.y, width: image.x + image.w - box.x - box.w, height: box.h }]} />
            <View style={[styles.box, { left: box.x, top: box.y, width: box.w, height: box.h }]}>
              <View style={[styles.corner, styles.tl]} />
              <View style={[styles.corner, styles.tr]} />
              <View style={[styles.corner, styles.bl]} />
              <View style={[styles.corner, styles.br]} />
            </View>
          </View>
        )}
      </View>
      <View style={styles.row}>
        <Button title="Cancel" variant="secondary" onPress={() => onDone(undefined)} />
        <Button title="Reset" variant="soft" onPress={() => image && setBox(image)} />
        <Button title="Done" onPress={use} />
      </View>
    </SafeAreaView>
  );
}

const HANDLE = 22;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  head: { paddingHorizontal: 16, paddingTop: 12, gap: 4 },
  hint: { color: C.muted, fontFamily: F.body },
  frame: { flex: 1, margin: 16, borderRadius: R.md, overflow: 'hidden', backgroundColor: C.surface },
  abs: { position: 'absolute' },
  shade: { position: 'absolute', backgroundColor: C.overlay },
  box: { position: 'absolute', borderWidth: 2, borderColor: C.primary },
  corner: { position: 'absolute', width: HANDLE, height: HANDLE, borderColor: C.primary },
  tl: { left: -4, top: -4, borderLeftWidth: 5, borderTopWidth: 5 },
  tr: { right: -4, top: -4, borderRightWidth: 5, borderTopWidth: 5 },
  bl: { left: -4, bottom: -4, borderLeftWidth: 5, borderBottomWidth: 5 },
  br: { right: -4, bottom: -4, borderRightWidth: 5, borderBottomWidth: 5 },
  row: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingBottom: 12 },
});
