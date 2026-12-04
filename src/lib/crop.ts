/** Pure geometry for the crop screen (no React Native, so it can be tested with `npx tsx`). */

export type Rect = { x: number; y: number; w: number; h: number };
export type PixelCrop = { originX: number; originY: number; width: number; height: number };
/** What the finger is dragging: a corner, an edge, or the whole box. */
export type DragMode = 'move' | 'tl' | 'tr' | 'bl' | 'br' | 't' | 'b' | 'l' | 'r';

/** Where an image of imgW×imgH sits when fitted ("contain") inside a frame of frameW×frameH. */
export function fitRect(imgW: number, imgH: number, frameW: number, frameH: number): Rect {
  const scale = Math.min(frameW / imgW, frameH / imgH);
  const w = imgW * scale;
  const h = imgH * scale;
  return { x: (frameW - w) / 2, y: (frameH - h) / 2, w, h };
}

/** Which part of the crop box a touch at (px, py) grabs, or null if it misses. tol = touch slop in points. */
export function hitTest(r: Rect, px: number, py: number, tol: number): DragMode | null {
  const nearL = Math.abs(px - r.x) <= tol;
  const nearR = Math.abs(px - (r.x + r.w)) <= tol;
  const nearT = Math.abs(py - r.y) <= tol;
  const nearB = Math.abs(py - (r.y + r.h)) <= tol;
  const inX = px >= r.x - tol && px <= r.x + r.w + tol;
  const inY = py >= r.y - tol && py <= r.y + r.h + tol;
  if (nearT && nearL) return 'tl';
  if (nearT && nearR) return 'tr';
  if (nearB && nearL) return 'bl';
  if (nearB && nearR) return 'br';
  if (nearT && inX) return 't';
  if (nearB && inX) return 'b';
  if (nearL && inY) return 'l';
  if (nearR && inY) return 'r';
  if (px > r.x && px < r.x + r.w && py > r.y && py < r.y + r.h) return 'move';
  return null;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** The crop box after dragging `mode` by (dx, dy) from `start`, kept inside `bounds` and at least `min` big. */
export function dragRect(start: Rect, mode: DragMode, dx: number, dy: number, bounds: Rect, min: number): Rect {
  if (mode === 'move') {
    return {
      ...start,
      x: clamp(start.x + dx, bounds.x, bounds.x + bounds.w - start.w),
      y: clamp(start.y + dy, bounds.y, bounds.y + bounds.h - start.h),
    };
  }
  let left = start.x;
  let top = start.y;
  let right = start.x + start.w;
  let bottom = start.y + start.h;
  if (mode.includes('l')) left = clamp(left + dx, bounds.x, right - min);
  if (mode.includes('r')) right = clamp(right + dx, left + min, bounds.x + bounds.w);
  if (mode.includes('t')) top = clamp(top + dy, bounds.y, bottom - min);
  if (mode.includes('b')) bottom = clamp(bottom + dy, top + min, bounds.y + bounds.h);
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** True when the box still covers (almost) the whole photo, so no crop is needed. */
export function isWhole(r: Rect, image: Rect, slop = 1) {
  return r.x - image.x <= slop && r.y - image.y <= slop && image.x + image.w - (r.x + r.w) <= slop && image.y + image.h - (r.y + r.h) <= slop;
}

/** Converts the on-screen box into a pixel crop of the original photo (imgW×imgH). */
export function toPixelCrop(r: Rect, image: Rect, imgW: number, imgH: number): PixelCrop {
  const sx = imgW / image.w;
  const sy = imgH / image.h;
  const originX = clamp(Math.round((r.x - image.x) * sx), 0, imgW - 1);
  const originY = clamp(Math.round((r.y - image.y) * sy), 0, imgH - 1);
  return {
    originX,
    originY,
    width: clamp(Math.round(r.w * sx), 1, imgW - originX),
    height: clamp(Math.round(r.h * sy), 1, imgH - originY),
  };
}
