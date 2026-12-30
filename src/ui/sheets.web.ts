// Pictures for the canvas, shrunk once to the size they are drawn at. A sheet of 320-pixel frames
// drawn at 160 then takes a quarter of the memory, and the browser never resizes it again.
import { Asset } from 'expo-asset';
import type { ImageSourcePropType } from 'react-native';

export interface Sheet {
  pic: ImageBitmap | HTMLImageElement | null;
  /** Size of one frame in the picture. */
  fw: number; fh: number;
  /** The painting's own frame size, once known. */
  full: number;
  busy: boolean; used: number;
}
const sheets = new Map<ImageSourcePropType, Sheet>();
const BUDGET = 160e6; // bytes
let line: Promise<unknown> = Promise.resolve();

async function load(src: ImageSourcePropType, s: Sheet, cols: number, rows: number, w: number, h: number) {
  const img = new Image();
  img.src = Asset.fromModule(src as number).uri;
  await img.decode();
  s.full = img.naturalWidth / cols;
  const fw = Math.min(Math.round(w), Math.round(s.full)), fh = Math.min(Math.round(h), Math.round(img.naturalHeight / rows));
  let pic: Sheet['pic'] = img;
  try { pic = await createImageBitmap(img, { resizeWidth: fw * cols, resizeHeight: fh * rows, resizeQuality: 'medium' }); } catch { /* an older browser draws the original */ }
  const old = s.pic;
  s.pic = pic;
  s.fw = pic === img ? s.full : fw;
  s.fh = pic === img ? img.naturalHeight / rows : fh;
  if (old && 'close' in old) old.close();
  trim();
}

function trim() {
  let total = 0;
  for (const s of sheets.values()) if (s.pic) total += s.pic.width * s.pic.height * 4;
  if (total < BUDGET) return;
  const now = performance.now();
  for (const [src, s] of [...sheets].sort((a, b) => a[1].used - b[1].used)) {
    if (total < BUDGET || now - s.used < 20000) return;
    if (!s.pic || s.busy) continue;
    total -= s.pic.width * s.pic.height * 4;
    if ('close' in s.pic) s.pic.close();
    sheets.delete(src);
  }
}

/** The sheet, once it has loaded. w and h are the size of a frame in screen pixels. */
export function sheetFor(src: ImageSourcePropType, cols: number, rows: number, w: number, h: number): Sheet | null {
  let s = sheets.get(src);
  if (!s) { s = { pic: null, fw: 0, fh: 0, full: Infinity, busy: false, used: 0 }; sheets.set(src, s); }
  s.used = performance.now();
  if (!s.busy && s.fw < s.full - 1 && s.fw < w * 0.85) {
    s.busy = true;
    const mine = s;
    // One at a time, so several new bugs never hold up the same frame.
    line = line.then(() => load(src, mine, cols, rows, w, h)).catch(() => { mine.full = 0; }).then(() => { mine.busy = false; });
  }
  return s.pic ? s : null;
}
