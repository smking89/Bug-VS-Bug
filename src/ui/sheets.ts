// Pictures for the phone's canvas, each shrunk once to the size it is drawn at. See sheets.web.ts for browsers.
import { Asset } from 'expo-asset';
import { Image, type ImageSourcePropType } from 'react-native';
import type { SkFont, SkTypeface } from '@shopify/react-native-skia';
import { type PhoneSheet, shrink, type SkiaApi } from './skiaPen';
import { tally } from '../tally';

const BUDGET = 170e6; // bytes of ready pictures
const sheets = new Map<ImageSourcePropType, PhoneSheet>();
let line: Promise<unknown> = Promise.resolve();
const breath = () => new Promise((r) => setTimeout(r, 40));

/** Where a bundled file can be read from: the copy on the phone, or inside a finished app. */
async function place(module: number) {
  const uri = Image.resolveAssetSource(module)?.uri ?? '';
  if (!uri.startsWith('http')) return uri;
  const asset = await Asset.fromModule(module).downloadAsync();
  return asset.localUri ?? uri;
}

export const makeSheets = (Skia: SkiaApi) => {
  const load = async (src: ImageSourcePropType, s: PhoneSheet, cols: number, rows: number, w: number, h: number) => {
    const data = await Skia.Data.fromURI(await place(src as number));
    const began = Date.now();
    const img = Skia.Image.MakeImageFromEncoded(data);
    data.dispose();
    if (!img) throw new Error('A picture could not be read');
    const old = s.pic;
    Object.assign(s, shrink(Skia, img, cols, rows, w, h));
    // The last frame handed over may still show the old one.
    if (old) setTimeout(() => old.dispose(), 500);
    tally.loads++; tally.loadMs += Date.now() - began;
    trim();
  };
  const trim = () => {
    let total = 0;
    for (const s of sheets.values()) if (s.pic) total += s.pic.width() * s.pic.height() * 4;
    tally.sheetMb = total / 1e6; tally.sheets = sheets.size;
    const now = Date.now();
    for (const [src, s] of [...sheets].sort((a, b) => a[1].used - b[1].used)) {
      if (total < BUDGET || now - s.used < 15000) return;
      if (!s.pic || s.busy) continue;
      total -= s.pic.width() * s.pic.height() * 4;
      s.pic.dispose();
      sheets.delete(src);
    }
  };
  /** The sheet, once it has loaded. w and h are the size of a frame in screen pixels. */
  return (src: ImageSourcePropType, cols: number, rows: number, w: number, h: number): PhoneSheet | null => {
    let s = sheets.get(src);
    if (!s) { s = { pic: null, fw: 0, fh: 0, full: Infinity, busy: false, used: 0 }; sheets.set(src, s); }
    s.used = Date.now();
    if (!s.busy && s.fw < s.full - 1 && s.fw < w * 0.8) {
      s.busy = true;
      const mine = s;
      // One at a time with a pause after each, so new bugs never hold up the battle for long.
      line = line.then(() => load(src, mine, cols, rows, w, h)).catch(() => { mine.full = 0; }).then(() => { mine.busy = false; }).then(breath);
    }
    return s.pic ? s : null;
  };
};

export const makeFont = (Skia: SkiaApi, module: number) => {
  let face: SkTypeface | null = null;
  place(module).then((uri) => Skia.Data.fromURI(uri)).then((d) => { face = Skia.Typeface.MakeFreeTypeFaceFromData(d); }).catch(() => {});
  return (size: number): SkFont | null => (face ? Skia.Font(face, size) : null);
};
