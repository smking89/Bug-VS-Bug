// The pen for phones, drawing on one Skia canvas the way Surface.web.tsx draws in a browser.
// The frame is recorded here and handed to the phone's graphics chip in one piece.
import type { ImageSourcePropType } from 'react-native';
import type { SkCanvas, SkFont, SkImage, SkPaint, Skia as SkiaValue } from '@shopify/react-native-skia';
import type { Strip } from '../art';
import type { Pen, Place } from './pen';

/** A sheet shrunk to the size it is drawn at. fw and fh are one frame, in its pixels. */
export type SkiaApi = typeof SkiaValue;
export interface PhoneSheet { pic: SkImage | null; fw: number; fh: number; full: number; busy: boolean; used: number }
export type SheetFor = (src: ImageSourcePropType, cols: number, rows: number, w: number, h: number) => PhoneSheet | null;

/** Skia's own numbers for these. */
const SRC_OVER = 3, SRC_IN = 5, FILL = 0, STROKE = 1, LINEAR = 1, NO_MIPMAP = 0;

export function shrink(Skia: SkiaApi, img: SkImage, cols: number, rows: number, w: number, h: number) {
  const full = img.width() / cols, tall = img.height() / rows;
  const fw = Math.max(1, Math.min(Math.round(w), Math.round(full))), fh = Math.max(1, Math.min(Math.round(h), Math.round(tall)));
  const surface = Skia.Surface.Make(fw * cols, fh * rows);
  if (!surface) return { pic: img, fw: full, fh: tall, full };
  // Mipmaps keep fine lines clean when a picture gets much smaller.
  surface.getCanvas().drawImageRectOptions(img, { x: 0, y: 0, width: img.width(), height: img.height() }, { x: 0, y: 0, width: fw * cols, height: fh * rows }, LINEAR, 2, null);
  surface.flush();
  const pic = surface.makeImageSnapshot();
  surface.dispose();
  img.dispose();
  return { pic, fw, fh, full };
}

export class SkiaPen implements Pen {
  private c!: SkCanvas;
  private readonly plain: SkPaint;
  private readonly fill: SkPaint;
  readonly cheapTint = true;
  private readonly tinted = new Map<string, SkPaint>();
  private readonly colors = new Map<string, Float32Array>();
  private readonly fonts = new Map<number, SkFont>();
  constructor(private readonly Skia: SkiaApi, private readonly sheetFor: SheetFor, private readonly sharp: number, private readonly font: (size: number) => SkFont | null) {
    this.plain = Skia.Paint();
    this.fill = Skia.Paint();
    this.fill.setAntiAlias(true);
  }
  begin(c: SkCanvas) { this.c = c; }
  key() {}
  /** #rgb, #rgba, #rrggbb or #rrggbbaa, read here because phones and browsers disagree about the short ones. */
  private color(css: string) {
    let v = this.colors.get(css);
    if (!v) {
      const long = css.length < 6 ? css.slice(1).replace(/./g, '$&$&') : css.slice(1);
      v = new Float32Array([0, 2, 4, 6].map((i) => (i < long.length ? parseInt(long.slice(i, i + 2), 16) / 255 : 1)));
      this.colors.set(css, v);
    }
    return v;
  }
  private tint(css: string) {
    let p = this.tinted.get(css);
    if (!p) { p = this.Skia.Paint(); p.setColorFilter(this.Skia.ColorFilter.MakeBlend(this.color(css), SRC_IN)); p.setBlendMode(SRC_OVER); this.tinted.set(css, p); }
    return p;
  }
  ready(s: Strip, w: number, h: number) { const cols = s.cols ?? s.frames; return !!this.sheetFor(s.sheet, cols, Math.ceil(s.frames / cols), w * this.sharp, h * this.sharp); }
  image(src: ImageSourcePropType, at: Place, l: number, t: number, w: number, h: number, tint?: string) { this.draw(src, 1, 1, 0, undefined, at, l, t, w, h, tint); }
  frame(s: Strip, n: number, at: Place, l: number, t: number, w: number, h: number, tint?: string) { const cols = s.cols ?? s.frames; this.draw(s.sheet, cols, Math.ceil(s.frames / cols), n, s.trim, at, l, t, w, h, tint); }
  private draw(src: ImageSourcePropType, cols: number, rows: number, n: number, trim: number[] | undefined, at: Place, l: number, t: number, w: number, h: number, tint?: string) {
    const alpha = Math.max(0, Math.min(1, at.alpha ?? 1));
    if (w <= 0 || h <= 0 || alpha < 0.01) return;
    const sheet = this.sheetFor(src, cols, rows, w * this.sharp, h * this.sharp);
    if (!sheet?.pic) return;
    const { c } = this, { fw, fh } = sheet;
    // Only the painted part of the frame, with a pixel to spare.
    let fx = 0, fy = 0, pw = fw, ph = fh;
    if (trim) {
      fx = Math.max(0, Math.floor((trim[n * 4] / 255) * fw) - 1); fy = Math.max(0, Math.floor((trim[n * 4 + 1] / 255) * fh) - 1);
      pw = Math.min(fw, Math.ceil((trim[n * 4 + 2] / 255) * fw) + 1) - fx; ph = Math.min(fh, Math.ceil((trim[n * 4 + 3] / 255) * fh) + 1) - fy;
      if (pw <= 0 || ph <= 0) return;
    }
    const paint = tint ? this.tint(tint) : this.plain;
    paint.setAlphaf(alpha);
    const from = { x: (n % cols) * fw + fx, y: Math.floor(n / cols) * fh + fy, width: pw, height: ph };
    const x = l + (fx / fw) * w, y = t + (fy / fh) * h, width = (pw / fw) * w, height = (ph / fh) * h;
    const sx = at.sx ?? 1, sy = at.sy ?? 1;
    if (!at.rot && sx === 1 && sy === 1) { c.drawImageRectOptions(sheet.pic, from, { x: at.x + x, y: at.y + y, width, height }, LINEAR, NO_MIPMAP, paint); return; }
    c.save();
    c.translate(at.x, at.y);
    if (at.rot) c.rotate((at.rot * 180) / Math.PI, 0, 0);
    if (sx !== 1 || sy !== 1) c.scale(sx, sy);
    c.drawImageRectOptions(sheet.pic, from, { x, y, width, height }, LINEAR, NO_MIPMAP, paint);
    c.restore();
  }
  oval(x: number, y: number, width: number, height: number, color: string) { this.fill.setStyle(FILL); this.fill.setColor(this.color(color)); this.c.drawOval({ x, y, width, height }, this.fill); }
  box(x: number, y: number, width: number, height: number, r: number, color: string) {
    const k = Math.min(r, width / 2, height / 2);
    this.fill.setStyle(FILL);
    this.fill.setColor(this.color(color));
    this.c.drawRRect({ rect: { x, y, width, height }, rx: k, ry: k }, this.fill);
  }
  ring(x: number, y: number, d: number, line: number, color: string) {
    this.fill.setStyle(STROKE); this.fill.setStrokeWidth(line); this.fill.setColor(this.color(color));
    this.c.drawCircle(x, y, Math.max(0, d / 2 - line / 2), this.fill);
  }
  text(s: string, x: number, y: number, size: number, scale: number, color: string, alpha: number) {
    // Font sizes in whole steps, so only a few fonts are ever made.
    const px = Math.max(8, Math.round(size));
    let font = this.fonts.get(px);
    if (!font) { const made = this.font(px); if (!made) return; this.fonts.set(px, (font = made)); }
    const { c, fill } = this, half = font.getGlyphWidths(font.getGlyphIDs(s)).reduce((a, b) => a + b, 0) / 2, down = px * 0.36;
    c.save();
    c.translate(x, y + size * 0.55);
    c.scale(scale, scale);
    fill.setStyle(STROKE); fill.setStrokeWidth(px * 0.14); fill.setColor(this.color('#000000aa')); fill.setAlphaf(0.66 * Math.max(0, alpha));
    c.drawText(s, -half, down + px * 0.05, fill, font);
    fill.setStyle(FILL); fill.setColor(this.color(color)); fill.setAlphaf(Math.max(0, alpha));
    c.drawText(s, -half, down, fill, font);
    c.restore();
  }
}
