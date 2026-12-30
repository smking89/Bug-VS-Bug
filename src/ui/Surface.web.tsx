// The battlefield in a browser: one canvas, painted once per frame.
import { createElement, type RefObject, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { ImageSourcePropType } from 'react-native';
import { BURST_ART, type BurstId, burstOf, DEBRIS, formArt, GUARDIAN_ART, shotOf, type Strip, stripsOf } from '../art';
import type { BugId } from '../game/data';
import { bodySize, sizeOf } from './paint';
import type { Pen, Place } from './pen';
import { EFFECTS } from '../game/shop';
import { getSave } from '../save';
import { sheetFor } from './sheets.web';
import { useStage } from './stage';

export interface SurfaceHandle { draw(): void }
const sharp = () => Math.min(2, devicePixelRatio || 1);

class CanvasPen implements Pen {
  dpr = 1;
  private scratch = document.createElement('canvas');
  private sc = this.scratch.getContext('2d')!;
  constructor(private readonly c: CanvasRenderingContext2D) {}
  begin(w: number, h: number) {
    const dpr = (this.dpr = sharp()), cw = Math.round(w * dpr), ch = Math.round(h * dpr), el = this.c.canvas;
    if (el.width !== cw || el.height !== ch) { el.width = cw; el.height = ch; }
    this.c.setTransform(1, 0, 0, 1, 0, 0);
    this.c.globalAlpha = 1;
    this.c.clearRect(0, 0, cw, ch);
  }
  key() {}
  ready(s: Strip, w: number, h: number) { const cols = s.cols ?? s.frames; return !!sheetFor(s.sheet, cols, Math.ceil(s.frames / cols), w * this.dpr, h * this.dpr); }
  image(src: ImageSourcePropType, at: Place, l: number, t: number, w: number, h: number, tint?: string) { this.draw(src, 1, 1, 0, undefined, at, l, t, w, h, tint); }
  frame(s: Strip, n: number, at: Place, l: number, t: number, w: number, h: number, tint?: string) { const cols = s.cols ?? s.frames; this.draw(s.sheet, cols, Math.ceil(s.frames / cols), n, s.trim, at, l, t, w, h, tint); }
  private draw(src: ImageSourcePropType, cols: number, rows: number, n: number, trim: number[] | undefined, at: Place, l: number, t: number, w: number, h: number, tint?: string) {
    const { c, dpr } = this;
    const sheet = sheetFor(src, cols, rows, w * dpr, h * dpr);
    if (!sheet || w <= 0 || h <= 0) return;
    const { fw, fh } = sheet;
    // Only the painted part of the frame, with a pixel to spare.
    let fx = 0, fy = 0, pw = fw, ph = fh;
    if (trim) {
      fx = Math.max(0, Math.floor((trim[n * 4] / 255) * fw) - 1); fy = Math.max(0, Math.floor((trim[n * 4 + 1] / 255) * fh) - 1);
      pw = Math.min(fw, Math.ceil((trim[n * 4 + 2] / 255) * fw) + 1) - fx; ph = Math.min(fh, Math.ceil((trim[n * 4 + 3] / 255) * fh) + 1) - fy;
    }
    let pic: CanvasImageSource = sheet.pic!, sx = (n % cols) * fw + fx, sy = Math.floor(n / cols) * fh + fy;
    if (tint) {
      const { sc, scratch } = this;
      if (scratch.width < pw || scratch.height < ph) { scratch.width = Math.max(scratch.width, pw); scratch.height = Math.max(scratch.height, ph); }
      sc.globalCompositeOperation = 'copy';
      sc.drawImage(pic, sx, sy, pw, ph, 0, 0, pw, ph);
      sc.globalCompositeOperation = 'source-in';
      sc.fillStyle = tint;
      sc.fillRect(0, 0, pw, ph);
      pic = scratch; sx = 0; sy = 0;
    }
    const rot = at.rot ?? 0, kx = (at.sx ?? 1) * dpr, ky = (at.sy ?? 1) * dpr, cos = rot ? Math.cos(rot) : 1, sin = rot ? Math.sin(rot) : 0;
    c.globalAlpha = Math.max(0, Math.min(1, at.alpha ?? 1));
    if (!rot && kx === dpr && ky === dpr && Math.abs(w * dpr - fw) < 3 && Math.abs(h * dpr - fh) < 3) {
      // Already the right size: copied pixel for pixel, which is much faster than resizing.
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(pic, sx, sy, pw, ph, Math.round((at.x + l) * dpr) + fx, Math.round((at.y + t) * dpr) + fy, pw, ph);
      return;
    }
    c.setTransform(cos * kx, sin * kx, -sin * ky, cos * ky, at.x * dpr, at.y * dpr);
    c.drawImage(pic, sx, sy, pw, ph, l + (fx / fw) * w, t + (fy / fh) * h, (pw / fw) * w, (ph / fh) * h);
  }
  private flat(alpha = 1) { this.c.globalAlpha = alpha; this.c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); }
  oval(x: number, y: number, w: number, h: number, color: string) { this.box(x, y, w, h, h / 2, color); }
  box(x: number, y: number, w: number, h: number, r: number, color: string) {
    this.flat();
    this.c.fillStyle = color;
    this.c.beginPath();
    this.c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
    this.c.fill();
  }
  ring(x: number, y: number, d: number, line: number, color: string) {
    this.flat();
    this.c.strokeStyle = color;
    this.c.lineWidth = line;
    this.c.beginPath();
    this.c.arc(x, y, Math.max(0, d / 2 - line / 2), 0, Math.PI * 2);
    this.c.stroke();
  }
  text(s: string, x: number, y: number, size: number, scale: number, color: string, alpha: number) {
    const { c, dpr } = this;
    c.globalAlpha = Math.max(0, alpha);
    c.setTransform(dpr * scale, 0, 0, dpr * scale, x * dpr, (y + size * 0.55) * dpr);
    c.font = `${size}px SairaCondensed_800ExtraBold`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = size * 0.14;
    c.strokeStyle = '#000a';
    c.strokeText(s, 0, size * 0.05);
    c.fillStyle = color;
    c.fillText(s, 0, 0);
  }
}

const COMMON: BurstId[] = ['land', 'dust', 'death-enemy', 'death-unit', 'merge-vortex', 'evolve'];

export function Surface({ paint, handle, forms }: { paint: (pen: Pen) => void; handle: RefObject<SurfaceHandle | null>; /** Bugs whose movement should be ready. */ forms: string }) {
  const stage = useStage();
  const el = useRef<HTMLCanvasElement>(null);
  const pen = useRef<CanvasPen>(null);
  const latest = useRef(() => {});
  const w = stage.w * stage.u, h = stage.h * stage.u;
  latest.current = () => {
    pen.current ??= new CanvasPen(el.current!.getContext('2d')!);
    pen.current.begin(w, h);
    paint(pen.current);
  };
  useImperativeHandle(handle, () => ({ draw: () => latest.current() }), []);
  // Also when something was picked or the window changed while the battle is paused.
  useLayoutEffect(() => { latest.current(); });
  useEffect(() => {
    const size = bodySize(stage) * sharp();
    const { guard, effect } = getSave();
    const warm = (s: Strip | undefined, d: number) => { if (s) { const cols = s.cols ?? s.frames; sheetFor(s.sheet, cols, Math.ceil(s.frames / cols), d, d); } };
    for (const f of forms.split(',').filter(Boolean)) {
      const [id, level] = f.split(':');
      const mine = sizeOf(stage, id, Number(level) || undefined) * sharp();
      const art = formArt(f);
      sheetFor(art.still, 1, 1, mine, mine);
      for (const s of stripsOf(art)) warm(s, mine / (s.scale ?? 1));
      if (!level) continue;
      sheetFor(shotOf(id as BugId), 1, 1, size * 0.6, size * 0.6);
      for (const kind of ['muzzle', 'impact'] as const) warm(BURST_ART[burstOf(kind, id as BugId)], size);
    }
    if (effect) warm(BURST_ART[EFFECTS[effect].burst], size * 2.1);
    for (const id of COMMON) warm(BURST_ART[id], size * 1.6);
    for (const s of Object.values(DEBRIS)) warm(s, size * 0.35);
    for (const id of guard) { warm(GUARDIAN_ART[id].idle, size); warm(GUARDIAN_ART[id].charge, size); }
  }, [forms, stage]);
  return createElement('canvas', { ref: el, style: { position: 'absolute', left: 0, top: 0, width: w, height: h, pointerEvents: 'none' } });
}
