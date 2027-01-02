// The pack opening itself: what is on screen at every moment, painted with the battlefield's pen.
// It only shows a finished list of cards. Nothing here rolls a card or saves one.
import type { ImageSourcePropType } from 'react-native';
import { type Art, artOf, CARD_HORNS, CARD_LIGHT, type CardArt, CARDS, GUARDIAN_ART, type Strip } from '../../art';
import { playSfx } from '../../audio/sfx';
import { type BugId, BUGS, type GuardianId } from '../../game/data';
import type { Pen, Place } from '../pen';
import { BACK, BOX, COLOR, CRACK, CROWN, EDGE, FX, type PackArt, PACKS, STRIP_TALL, TEAR } from './art';
import { FINISH_WORD, type OpenedPack, type PackCard, type PackSize, RANK } from './types';

export const CARD_RATIO = 720 / 1020;
const GROUND = 0.94; // how far down its frame a bug's feet are, as in Sprite.tsx
const out3 = (q: number) => 1 - (1 - q) ** 3, in2 = (q: number) => q * q, same = (q: number) => q;
const DEG = Math.PI / 180;
const FOIL = ['#ff6ad5', '#c774e8', '#8795e8', '#94d0ff', '#8affc1', '#fff59a', '#ffb36a'];
const SHINE = { foil: '', full: '#ffd76a', glass: '#bfeaff' } as const;

/** Draws everything a little smaller or shifted: the show is laid out once, then fitted to the window and shaken. */
class Lens implements Pen {
  pen!: Pen; k = 1; ox = 0; oy = 0; w = 0; h = 0;
  get cheapTint() { return this.pen.cheapTint; }
  private at(p: Place): Place { return { ...p, x: p.x * this.k + this.ox, y: p.y * this.k + this.oy }; }
  key(name: string) { this.pen.key(name); }
  ready(s: Strip, w: number, h: number) { return this.pen.ready(s, w * this.k, h * this.k); }
  image(src: ImageSourcePropType, at: Place, l: number, t: number, w: number, h: number, tint?: string) { const k = this.k; this.pen.image(src, this.at(at), l * k, t * k, w * k, h * k, tint); }
  frame(s: Strip, n: number, at: Place, l: number, t: number, w: number, h: number, tint?: string) { const k = this.k; this.pen.frame(s, n, this.at(at), l * k, t * k, w * k, h * k, tint); }
  oval(x: number, y: number, w: number, h: number, color: string) { const k = this.k; this.pen.oval(x * k + this.ox, y * k + this.oy, w * k, h * k, color); }
  box(x: number, y: number, w: number, h: number, r: number, color: string) { const k = this.k; this.pen.box(x * k + this.ox, y * k + this.oy, w * k, h * k, r * k, color); }
  ring(x: number, y: number, d: number, line: number, color: string) { const k = this.k; this.pen.ring(x * k + this.ox, y * k + this.oy, d * k, line * k, color); }
  text(s: string, x: number, y: number, size: number, scale: number, color: string, alpha: number) { const k = this.k; this.pen.text(s, x * k + this.ox, y * k + this.oy, size * k, scale, color, alpha); }
  /** One color over the whole canvas, whatever the fit. */
  cover(color: string, alpha: number) { if (alpha > 0.01) this.pen.box(-40, -40, this.w + 80, this.h + 80, 0, color + Math.round(Math.min(1, alpha) * 255).toString(16).padStart(2, '0')); }
}

interface Item { z: number; t0: number; dead?: boolean; draw: (pen: Lens, t: number) => boolean | void }
interface Card { /** The word above an Apex or a Royal while it is the big card. */ word?: Item; p: PackCard; art?: CardArt; x: number; y: number; s: number; rot: number; /** 0 shows the back, 1 the front. */ face: number; z: number; edge: number; alpha: number; /** When its frame began to move, or -1. */ live: number; item: Item }
interface Torn { art: PackArt; x: number; y: number; w: number; h: number; /** How far the tear has come, 0 to 1. */ p: number; dir: number; drop: number; dropRot: number; fly: number; color: string; light: number; sx: number; sy: number; item: Item }
interface Play { x: number; y: number; w: number; h: number; ax?: number; ay?: number; /** Milliseconds per frame. */ times?: number[]; fps?: number; from?: number; to?: number; rot?: number; flip?: boolean; wait?: number; alpha?: number; /** Fades from each frame into the next. */ blend?: boolean; z?: number }

/** Above this many cards the list scrolls, so that every card stays large enough to read. */
export const MOST_AT_ONCE = 10;
/** Pulls that get their own moment: the 14 Apex Guardians and the Royals. */
export const grandOf = (p: PackCard, art = cardOf(p.creature)): 'apex' | 'royal' | null => (p.royal || p.creature.startsWith('royal-') || (art?.kind as string) === 'royal' ? 'royal' : art?.kind === 'guardian' ? 'apex' : null);
export const GRAND_WORD = { apex: 'APEX GUARDIAN', royal: 'ROYAL' } as const;
export function cardOf(id: string) { return CARDS.find((c) => c.id === id && c.stage === 1) ?? CARDS.find((c) => c.id === id); }
const lightOf = (art: CardArt): Strip | undefined => CARD_LIGHT[art.kind === 'guardian' ? `guardian-${art.rarity}` : art.rarity];
/** The creature's own movement, for when a UR comes out of its card. */
function bodyOf(card: CardArt): Art | undefined {
  if (card.kind === 'guardian') return GUARDIAN_ART[card.id as GuardianId];
  return card.id in BUGS ? artOf(card.id as BugId, 1) : undefined;
}

export class Show {
  /** 'play' while packs are opened, 'summary' once everything is laid out. */
  phase: 'play' | 'summary' = 'play';
  skip = false;
  private now = 0;
  private items: Item[] = [];
  private tweens: { t0: number; ms: number; ease: (q: number) => number; fn: (q: number) => void; done: () => void }[] = [];
  private waits: { at: number; go: () => void }[] = [];
  private onTap: (() => void) | null = null;
  private tear: { T: Torn; moved: number; hint: (() => void) | null; done: () => void; over: boolean } | null = null;
  private lens = new Lens();
  private shakeAmp = 0; private shakeUntil = 0;
  private dark = 0; private darkNow = 0; private flash = 0;
  private said = ''; private saidAt = 0; /** Where the line of words sits, when not under the big card. */ private saidY = 0;
  private warming = true;
  private quiet = 0;
  /** The big card in the middle. */
  private readonly f: { x: number; y: number; w: number; h: number };
  private readonly all: PackCard[];

  constructor(private readonly size: PackSize, private readonly packs: OpenedPack[], /** The size it is laid out for, in screen points. */ readonly W: number, readonly H: number, /** Room to leave at the bottom corners for the Skip button. */ private readonly corner: number, private readonly changed: () => void) {
    const h = Math.min(H * 0.5, (W * 0.8) / CARD_RATIO);
    this.f = { x: W / 2, y: H * 0.47, w: h * CARD_RATIO, h };
    this.all = packs.flatMap((p) => p.cards);
    void this.run();
  }

  // ---------- time ----------
  /** Moves the show on by this many milliseconds. */
  tick(dt: number) {
    const now = (this.now += Math.min(dt, 100));
    for (const t of [...this.tweens]) {
      const q = this.skip ? 1 : Math.min(1, (now - t.t0) / t.ms);
      t.fn(t.ease(q));
      if (q >= 1) { this.tweens.splice(this.tweens.indexOf(t), 1); t.done(); }
    }
    for (const w of [...this.waits]) if (this.skip || w.at <= now) { this.waits.splice(this.waits.indexOf(w), 1); w.go(); }
    this.darkNow += (this.dark - this.darkNow) * Math.min(1, dt / 170);
    this.flash = Math.max(0, this.flash - dt / 450);
    if (this.phase === 'summary') this.quiet += dt;
  }
  /** Nothing moves any more, so painting can rest. */
  get still() { return this.phase === 'summary' && this.quiet > 2500; }
  private wait(ms: number) { return this.skip ? Promise.resolve() : new Promise<void>((go) => this.waits.push({ at: this.now + ms, go })); }
  private tween(ms: number, fn: (q: number) => void, ease = same) {
    if (this.skip) { fn(ease(1)); return Promise.resolve(); }
    return new Promise<void>((done) => this.tweens.push({ t0: this.now, ms, ease, fn, done }));
  }
  private tapped() { return this.skip ? Promise.resolve() : new Promise<void>((go) => { this.onTap = go; }); }
  private add(z: number, draw: Item['draw']): Item { const i = { z, t0: this.now, draw }; this.items.push(i); return i; }
  private shake(amp: number, ms = 400) { if (!this.skip) { this.shakeAmp = amp * (this.H / 780); this.shakeUntil = this.now + ms; } }
  private say(s: string, y = 0) { this.said = s; this.saidAt = this.now; this.saidY = y; }
  private sfx(name: string) { if (!this.skip) playSfx(name); }

  // ---------- fingers ----------
  /** A finger moved this far sideways since it went down, in screen points. */
  drag(dx: number) {
    const t = this.tear;
    if (!t || t.over) return;
    const T = t.T, far = Math.abs(dx) / this.lens.k;
    t.moved = Math.max(t.moved, far);
    if (far < 8) return;
    if (T.p < 0.03) T.dir = dx > 0 ? 1 : -1;
    const n = Math.min(1, far / (T.w * 0.85));
    if (n > T.p) { T.p = n; if (t.hint && n > 0.55) { t.hint(); t.hint = null; } }
    if (T.p > 0.93) this.finishTear();
  }
  /** The finger went up. */
  release() {
    const t = this.tear;
    if (t && !t.over) { if (t.moved < 8 || t.T.p > 0.7) this.finishTear(); t.moved = 0; return; }
    const go = this.onTap;
    this.onTap = null;
    go?.();
  }
  /** Straight to the summary. */
  skipAll() {
    if (this.phase !== 'play') return;
    this.skip = true;
    if (this.tear && !this.tear.over) this.finishTear();
    const go = this.onTap;
    this.onTap = null;
    go?.();
  }
  private finishTear() {
    const t = this.tear!;
    if (t.over) return;
    t.over = true;
    const from = t.T.p;
    void this.tween(430 * (1 - from), (q) => { t.T.p = from + (1 - from) * q; }).then(() => { t.T.p = 1; this.tear = null; t.done(); });
  }

  // ---------- painting ----------
  paint(pen: Pen, w: number, h: number) {
    const L = this.lens, k = Math.min(w / this.W, h / this.H);
    L.pen = pen; L.k = k; L.w = w; L.h = h;
    const left = this.shakeUntil - this.now, amp = left > 0 ? (this.shakeAmp * left) / 400 : 0;
    L.ox = (w - this.W * k) / 2 + (Math.random() - 0.5) * amp; L.oy = (h - this.H * k) / 2 + (Math.random() - 0.5) * amp;
    if (this.warming) this.warm(L);
    let darkened = this.darkNow < 0.01;
    for (const i of [...this.items].sort((a, b) => a.z - b.z)) {
      if (!darkened && i.z >= 50) { L.cover('#050203', this.darkNow); darkened = true; }
      if (i.dead || i.draw(L, this.now - i.t0) === false) this.items.splice(this.items.indexOf(i), 1);
    }
    if (!darkened) L.cover('#050203', this.darkNow);
    L.cover('#ffe3e0', this.flash * 0.8);
    if (this.said) {
      const size = Math.max(15, Math.min(34, this.H * 0.05));
      L.text(this.said, this.W / 2, this.saidY || this.f.y + this.f.h / 2 + size * 0.5, size, 1, '#f0c763', Math.min(1, (this.now - this.saidAt) / 200));
    }
  }
  /** Asks for the pictures of what comes next, far off the screen, so that nothing pops in late. */
  private warm(L: Lens) {
    const { f } = this, far = { x: -1e5, y: -1e5, alpha: 0.02 };
    const cards = this.size === 'box' ? this.packs.map((p) => p.cards[p.cards.length - 1]) : this.all;
    L.image(BACK, far, 0, 0, f.w, f.h);
    for (const p of cards) {
      const art = cardOf(p.creature);
      if (!art) continue;
      L.image(art.image, far, 0, 0, f.w, f.h);
      const light = lightOf(art);
      if (light && art.rarity !== 'N') L.ready(light, f.w, f.h);
      if (art.rarity !== 'UR') continue;
      const out = this.comesOut(art);
      L.image(CARD_HORNS.image, far, 0, 0, (CARD_HORNS.r[2] * f.w) / 720, (CARD_HORNS.r[3] * f.w) / 720);
      if (out?.roar) { const d = (out.size * out.lim) / (out.roar.scale ?? 1); L.ready(out.roar, d, d); }
    }
    for (const r of new Set(cards.map((p) => p.rarity))) {
      L.image(EDGE[r], far, 0, 0, f.w * 1.43, f.h * 1.304);
      if (r === 'N') L.ready(FX.land, f.w * 1.2, f.w * 1.2);
      if (r === 'R') L.ready(FX.blue, f.w * 0.9, f.w * 0.9);
      if (r === 'SR') L.ready(FX.crystal, f.w * 1.5, f.h * 1.3);
      if (r === 'SSR') L.ready(FX.gold, f.w * 1.5, f.h * 1.3);
      if (r === 'UR') { L.ready(FX.knot, f.h * 0.95, f.h * 1.08); L.ready(FX.redbolt, f.h * 0.6, f.h * 1.6); L.ready(FX.burst, f.w * 1.9, f.w * 2.06); }
    }
  }

  private makeCard(p: PackCard, x: number, y: number, s: number, z: number): Card {
    const c: Card = { p, art: cardOf(p.creature), x, y, s, rot: 0, face: 0, z, edge: 0, alpha: 1, live: -1, item: null! };
    c.item = this.add(z, (pen) => this.drawCard(pen, c));
    return c;
  }
  /** Words over the card back of a creature this version doesn't know. */
  private unknown(pen: Lens, x: number, y: number, w: number, alpha: number) {
    const size = Math.max(13.5, w * 0.105), bh = size * 3.1;
    pen.box(x - w * 0.47, y - bh / 2, w * 0.94, bh, size * 0.3, '#050604' + Math.round(Math.min(1, alpha) * 225).toString(16).padStart(2, '0'));
    pen.text('NEW CREATURE', x, y - size * 1.3, size, 1, '#f0c763', alpha);
    pen.text(w > size * 9 ? 'Update the game to see it' : 'Update the game', x, y - size * 0.1, size * (w > size * 9 ? 0.9 : 1), 1, '#eceae4', alpha);
  }
  /** The cards in the order the summary shows them. */
  get list(): PackCard[] {
    const all = this.all;
    return all.length > MOST_AT_ONCE ? [...all].sort((a, b) => RANK[b.rarity] - RANK[a.rarity] || Number(b.finish !== 'normal') - Number(a.finish !== 'normal')) : all;
  }
  get kept() { return this.all.filter((p) => p.fresh === false).length; }
  private drawCard(pen: Lens, c: Card) {
    const { f, now } = this, w = f.w * c.s, h = f.h * c.s, front = c.face >= 0.5 && !!c.art;
    const at: Place = { x: c.x, y: c.y, rot: c.rot * DEG, sx: Math.max(0.02, Math.abs(1 - 2 * c.face)), alpha: c.alpha };
    c.item.z = c.z;
    if (c.edge > 0.01) pen.image(EDGE[c.p.rarity], { ...at, alpha: c.edge * c.alpha }, -w * 0.715, -h * 0.652, w * 1.43, h * 1.304);
    if (!front) {
      pen.image(BACK, at, -w / 2, -h / 2, w, h);
      // A creature this version of the game has no picture of yet: say so, so it isn't taken for a card without art.
      if (!c.art && c.face >= 1) this.unknown(pen, c.x, c.y, w, c.alpha);
      return;
    }
    const art = c.art!, k = w / 720;
    if (art.rarity === 'UR') { const r = CARD_HORNS.r; pen.image(CARD_HORNS.image, at, -w / 2 + r[0] * k, -h / 2 + r[1] * k, r[2] * k, r[3] * k); }
    pen.image(art.image, at, -w / 2, -h / 2, w, h);
    if (c.face < 1) return;
    const light = lightOf(art);
    if (c.live >= 0 && light && c.p.finish === 'normal') {
      const t = now - c.live;
      pen.frame(light, Math.floor((t / 1000) * light.fps) % light.frames, { ...at, alpha: Math.min(1, t / 400) * c.alpha }, -w / 2, -h / 2, w, h);
    }
    // Special finishes shimmer: foil through the rainbow, full art in gold, glass in pale blue.
    if (c.p.finish !== 'normal') {
      const tint = SHINE[c.p.finish] || FOIL[Math.floor(now / 170) % FOIL.length];
      pen.image(art.image, { ...at, alpha: (0.13 + 0.09 * Math.sin(now / 260)) * c.alpha }, -w / 2, -h / 2, w, h, tint);
    }
  }
  private to(c: Card, x: number, y: number, s: number, rot: number, ms: number, z = c.z) {
    const a = { x: c.x, y: c.y, s: c.s, rot: c.rot };
    c.z = z;
    return this.tween(ms, (q) => { c.x = a.x + (x - a.x) * q; c.y = a.y + (y - a.y) * q; c.s = a.s + (s - a.s) * q; c.rot = a.rot + (rot - a.rot) * q; }, out3);
  }
  private flip(c: Card, ms: number) { this.sfx('pack_flip'); return this.tween(ms, (q) => { c.face = q; }, (q) => q * q * (3 - 2 * q)); }

  /** Plays a painted effect once. x, y is where its anchor goes; w, h the size of one frame. */
  private play(strip: Strip, o: Play) {
    if (this.skip) return;
    const a = o.from ?? 0, b = o.to ?? strip.frames - 1, T = o.times ?? Array<number>(b - a + 1).fill(1000 / (o.fps ?? strip.fps));
    let total = 0;
    const ends = T.map((x) => (total += x)), ax = o.ax ?? 0.5, ay = o.ay ?? 0.5;
    this.add(o.z ?? 70, (pen, t) => {
      t -= o.wait ?? 0;
      if (t < 0) return;
      if (t >= total || this.skip) return false;
      const n = ends.findIndex((e) => t < e), at: Place = { x: o.x, y: o.y, rot: o.rot, sx: o.flip ? -1 : 1, alpha: o.alpha ?? 1 };
      pen.frame(strip, a + n, at, -ax * o.w, -ay * o.h, o.w, o.h);
      if (o.blend && n < T.length - 1) pen.frame(strip, a + n + 1, { ...at, alpha: (at.alpha ?? 1) * ((t - (ends[n] - T[n])) / T[n]) }, -ax * o.w, -ay * o.h, o.w, o.h);
    });
  }

  // ---------- the sealed pack ----------
  private torn(art: PackArt, x: number, y: number, h: number): Torn {
    const w = h * art.ratio, N = art.strip.frames, sw = w / N, sh = h * STRIP_TALL;
    const T: Torn = { art, x, y, w, h, p: 0, dir: 1, drop: 0, dropRot: 0, fly: 0, color: '#fff1c4', light: 1, sx: 1, sy: 1, item: null! };
    T.item = this.add(30, (pen) => {
      const top = T.y - (h / 2) * T.sy, p = T.p;
      // Light out of the opening, behind the pack.
      if (p > 0.02 && T.light > 0.02) {
        const lw = w * (0.7 + 1.1 * Math.min(1, p * 1.2)), lh = (lw * 478) / 1024;
        pen.image(CRACK, { x: T.x, y: top + TEAR * h, alpha: T.light * Math.min(1, p * 2) }, -lw / 2, -lh * 0.62, lw, lh, T.color);
      }
      pen.image(art.body, { x: T.x, y: T.y + T.drop, rot: T.dropRot, sx: T.sx, sy: T.sy, alpha: 1 - Math.min(1, T.drop / (this.H * 0.9)) * 0.4 }, -w / 2, -h / 2, w, h);
      if (T.fly >= 1) return;
      // The torn part of the strip curls up slice by slice; once it is off, the whole strip flies away.
      const lift = (d: number) => -((d * d) / w) * 0.62 - d * 0.1;
      const turn = T.fly * 1.5 * T.dir, cos = Math.cos(turn), sin = Math.sin(turn);
      const cx = T.x + T.fly * w * 0.7 * T.dir, cy = top + sh / 2 - T.fly * h * 0.55, alpha = 1 - T.fly * T.fly;
      for (let i = 0; i < N; i++) {
        const mid = (i + 0.5) / N, u = T.dir > 0 ? mid : 1 - mid, d = u < p ? (p - u) * w : 0;
        const lx = (mid - 0.5) * w * T.sx, ly = lift(d), rot = d ? Math.atan((2 * d * 0.62) / w + 0.1) * T.dir : 0;
        pen.frame(art.strip, i, { x: cx + lx * cos - ly * sin, y: cy + lx * sin + ly * cos, rot: rot + turn, sx: T.sx, alpha }, -sw / 2 - 0.4, -sh / 2, sw + 0.8, sh);
      }
    });
    return T;
  }
  /** Bits of wrapper that fly off when the strip comes away. */
  private scraps(T: Torn, n: number) {
    const N = T.art.strip.frames, top = T.y - T.h / 2 + TEAR * T.h, k = this.H / 780;
    for (let i = 0; i < n && !this.skip; i++) {
      const slice = Math.floor(Math.random() * N), x0 = T.x + (Math.random() - 0.5) * T.w, vx = (Math.random() - 0.5) * 420 * k, vy = (-260 - Math.random() * 380) * k;
      const r = Math.random() * 6, vr = (Math.random() - 0.5) * 14, life = 900 + Math.random() * 500, s = 0.3 + Math.random() * 0.4, w = (T.w / N) * s, h = T.h * STRIP_TALL * s;
      this.add(32, (pen, t) => {
        if (t > life) return false;
        const q = t / 1000;
        pen.frame(T.art.strip, slice, { x: x0 + vx * q, y: top + vy * q + 620 * k * q * q, rot: r + vr * q, sy: Math.cos(q * 9 + r), alpha: Math.min(1, (life - t) / 300) }, -w / 2, -h / 2, w, h);
      });
    }
  }
  private tearing(T: Torn, hint: () => void) {
    if (this.skip) { T.p = 1; return Promise.resolve(); }
    return new Promise<void>((done) => { this.tear = { T, moved: 0, hint, done, over: false }; });
  }

  // ---------- the script ----------
  private async run() {
    if (this.size === 'box') await this.box();
    else for (const pack of this.packs) await this.pack(pack, this.size);
    this.summary();
  }

  private async pack(pack: OpenedPack, kind: 'mini' | 'booster' | 'jumbo') {
    const { W, H, f } = this, art = PACKS[kind], k = H / 780;
    const ph = Math.min(H * art.tall, (W * art.wide) / art.ratio), x = W / 2, y = H * 0.5;
    const T = this.torn(art, x, y - H, ph);
    await this.tween(360, (q) => { T.y = y - H * (1 - q); }, in2);
    this.play(FX.land, { x, y: y + ph * 0.5, w: T.w * 1.9, h: T.w * 1.9, ay: 0.74, z: 28 });
    this.shake(10, 250);
    void this.tween(260, (q) => { const s = Math.sin(q * Math.PI) * 0.05 * (1 - q); T.sy = 1 - s; T.sx = 1 + s; });
    // Sometimes the light gives the best card away early.
    const tell = Math.random() < (pack.god ? 1 : ({ UR: 0.6, SSR: 0.6, SR: 0.4 } as Record<string, number>)[pack.best] ?? 0);
    this.say('Swipe across the top to tear', Math.min(H * 0.93, y + ph / 2 + H * 0.015));
    await this.tearing(T, () => { if (tell) { T.color = COLOR[pack.best]; if (RANK[pack.best] > 2) this.shake(12, 500); } });
    this.say('');
    if (tell) T.color = COLOR[pack.best];
    this.sfx('pack_tear'); this.shake(9, 220); this.scraps(T, 14);
    const n = pack.cards.length, ps = (T.w * 0.86) / f.w;
    const cs = pack.cards.map((p, i) => this.makeCard(p, x, y + ph * 0.06, ps, i));
    void this.tween(480, (q) => { T.fly = q; T.light = 1 - q * 0.6; }, out3);
    await this.wait(150);
    this.sfx('pack_cards_out');
    // Cards still to turn wait in a fan at the bottom; turned ones line up along the top.
    const fan = (i: number, left: number): [number, number, number, number] => {
      const m = n - left, j = i - left - (m - 1) / 2, sm = Math.min(0.3, (150 * k) / f.h), step = Math.max(f.w * sm * 0.1, Math.min(f.w * sm * 0.62, (W - 2 * this.corner - f.w * sm) / Math.max(1, n - 1)));
      return [W / 2 + j * step, H - 40 * k - f.h * sm * 0.3 + j * j * Math.min(3, 12 / n) * k, sm, j * Math.min(7, 50 / n)];
    };
    const small = (i: number): [number, number, number, number] => {
      const sm = Math.min(0.24, (H * 0.13) / f.h), gap = Math.min(f.w * sm * 1.12, (W - 14 - f.w * sm) / Math.max(1, n - 1));
      return [W / 2 + (i - (n - 1) / 2) * gap, H * 0.02 + (f.h * sm) / 2, sm, 0];
    };
    cs.forEach((c, i) => void this.to(c, x + (i - (n - 1) / 2) * f.w * Math.min(0.1, 0.6 / n), y - ph * 0.36, ps * 0.96, (i - (n - 1) / 2) * Math.min(5, 30 / n), 330));
    await this.wait(300);
    void this.tween(420, (q) => { T.drop = q * H; T.dropRot = Math.sqrt(q) * 0.35; T.light = 0.4 * (1 - q); }, in2).then(() => { T.item.dead = true; });
    await this.wait(160);
    cs.forEach((c, i) => void this.to(c, ...fan(i, 0), 420));
    await this.wait(330);
    if (pack.god && !this.skip) { this.say('A God Pack! Every card is an SSR or a UR'); this.sfx('login_reward'); await this.wait(1100); }
    for (let i = 0; i < n && !this.skip; i++) {
      const c = cs[i];
      void this.to(c, f.x, f.y, 1, 0, 330, 60);
      for (let j = i + 1; j < n; j++) void this.to(cs[j], ...fan(j, i + 1), 300);
      await this.wait(280);
      this.say('Tap to flip');
      if (RANK[c.p.rarity] > 1) c.edge = 0.55;
      await this.tapped();
      if (this.skip) break;
      await this.grand(c);
      this.say(this.label(c));
      await this.wait(120);
      await this.tapped();
      c.live = -1; c.edge = 0; if (c.word) c.word.dead = true;
      void this.to(c, ...small(i), 300, 20 + i);
    }
    this.say('');
    this.dark = 0;
    await this.wait(260);
    for (const c of cs) c.item.dead = true;
    T.item.dead = true;
  }

  /** A box shows the best card of each of its packs, one after the other. */
  private async box() {
    const { W, H, f } = this, bw = Math.min(W * 0.86, H * 0.42 * BOX.ratio), bh = bw / BOX.ratio, x = W / 2, y = H * 0.56, lh = bw / BOX.lidRatio;
    const b = { y: y - H, alpha: 1, lx: 0, ly: 0, lrot: 0, lalpha: 1 };
    const item = this.add(30, (pen) => {
      pen.image(BOX.box, { x, y: b.y, alpha: b.alpha }, -bw / 2, -bh / 2, bw, bh);
      if (b.lalpha > 0.01) pen.image(BOX.lid, { x: x + b.lx, y: b.y - bh / 2 + bh * 0.4 - lh / 2 + b.ly, rot: b.lrot, alpha: b.lalpha * b.alpha }, -bw / 2, -lh / 2, bw, lh);
    });
    await this.tween(380, (q) => { b.y = y - H * (1 - q); }, in2);
    this.play(FX.land, { x, y: y + bh * 0.5, w: bw * 1.3, h: bw * 1.3, ay: 0.74, z: 28 });
    this.shake(12, 280);
    this.say('Tap to open the box', y + bh / 2 + H * 0.03);
    await this.tapped();
    this.say('');
    this.sfx('pack_box_rip'); this.shake(16, 380);
    void this.tween(620, (q) => { b.lx = bw * 0.6 * q; b.ly = -H * q; b.lrot = 70 * DEG * q; b.lalpha = 1 - q * q; }, out3);
    await this.wait(420);
    await this.tween(380, (q) => { b.y = y + H * q; b.alpha = 1 - q; }, in2);
    item.dead = true;
    for (let i = 0; i < this.packs.length && !this.skip; i++) {
      const pack = this.packs[i], c = this.makeCard(pack.cards[pack.cards.length - 1], f.x, H + f.h, 0.6, 60);
      c.rot = 12;
      this.sfx('pack_cards_out');
      await this.to(c, f.x, f.y, 1, 0, 380);
      c.edge = 0.6;
      this.say(`Pack ${i + 1} of ${this.packs.length}${pack.god ? ', a God Pack!' : ''}: tap to flip`);
      await this.tapped();
      if (!this.skip) { await this.grand(c); this.say(this.label(c)); await this.wait(120); await this.tapped(); }
      this.say('');
      c.live = -1; c.edge = 0; if (c.word) c.word.dead = true;
      await this.to(c, f.x, -f.h, 0.5, -8, 240);
      c.item.dead = true;
    }
    this.dark = 0;
  }

  private label({ p, art }: Card) {
    const grand = grandOf(p, art);
    return [art?.name ?? 'New creature', grand === 'apex' ? 'Apex Guardian' : grand === 'royal' ? 'Royal' : '', FINISH_WORD[p.finish], p.fresh ? 'new!' : p.copy ? `copy ${p.copy}` : ''].filter(Boolean).join(', ');
  }

  /** An Apex Guardian or a Royal is announced by name before its card turns, and again once it has. Only words, a shake and the crown: nothing heavy. */
  private async grand(c: Card) {
    const kind = grandOf(c.p, c.art);
    if (!kind || this.skip) { await this.reveal(c); return; }
    const { f } = this, word = GRAND_WORD[kind], size = Math.min(this.H * 0.075, (this.W * 0.86) / (word.length * 0.5)), wy = f.y - f.h / 2 - size * 1.55;
    let hit = this.now, crownAt = -1;
    this.say(''); this.dark = Math.max(this.dark, 0.72);
    this.sfx('login_reward'); this.shake(10, 300);
    c.word = this.add(80, (pen) => {
      // The word slams down to size, with a darker copy behind it as a rim.
      // The crown takes the word's place as it lands.
      const q = Math.min(1, (this.now - hit) / 240), s = 1 + (1 - out3(q)) * 1.3, a = Math.min(1, q * 2) * (crownAt >= 0 ? Math.max(0, 1 - (this.now - crownAt) / 200) : 1);
      pen.text(word, f.x, wy + size * 0.06, size, s * 1.03, '#1a0d02', a * 0.9);
      pen.text(word, f.x, wy, size, s, kind === 'royal' ? '#ffd76a' : '#f0c763', a);
      if (crownAt >= 0) {
        // The logo's crown comes down onto the card.
        const d = Math.min(1, (this.now - crownAt) / 320), cw = f.w * 0.62, ch = cw / CROWN.ratio, y = f.y - f.h / 2 - ch * 0.42 - (1 - in2(d)) * this.H * 0.6;
        pen.image(CROWN.image, { x: f.x, y, alpha: Math.min(1, d * 3) }, -cw / 2, -ch / 2, cw, ch);
      }
    });
    await this.wait(620);
    await this.reveal(c);
    if (this.skip) return;
    if (kind === 'apex') { hit = this.now; this.sfx('login_reward'); this.shake(12, 320); }
    if (kind === 'royal') { crownAt = this.now; await this.wait(320); this.sfx('reveal_ssr'); this.shake(18, 420); }
    await this.wait(260);
  }
  /** Turns the big card over, with more of a show the rarer it is. */
  private async reveal(c: Card) {
    const { f } = this, r = c.p.rarity, x = f.x, y = f.y;
    this.say('');
    c.edge = r === 'N' ? 0.5 : 1;
    const grow = { x, y, w: (f.w * 1.05 * 384) / 268, h: (f.h * 1.04 * 512) / 409, ay: 0.49 }, pour = { x, y, w: (f.w * 1.04 * 384) / 268, h: (f.h * 1.02 * 512) / 418, ay: 0.48 };
    if (r === 'N') {
      await this.wait(160); void this.flip(c, 320); await this.wait(190);
      this.sfx('reveal_n');
      this.play(FX.land, { x, y: y + f.h * 0.54, w: f.w * 1.2, h: f.w * 1.2, ay: 0.74, fps: 20, from: 1 });
      await this.wait(200);
    } else if (r === 'R') {
      await this.wait(330); void this.flip(c, 400); await this.wait(230);
      this.sfx('reveal_r'); this.shake(5, 180);
      [[-0.5, -0.42, 1], [0.5, -0.1, 1.25], [-0.46, 0.38, 1.1], [0.42, 0.46, 0.8]].forEach(([dx, dy, s], i) => this.play(FX.blue, { x: x + dx * f.w, y: y + dy * f.h, w: f.w * 0.9 * s, h: f.w * 0.9 * s, rot: i * 1.7, fps: 20, wait: i * 55 }));
      await this.wait(260);
    } else if (r === 'SR') {
      // Crystal grows over the card, which turns unseen beneath it, and then shatters.
      this.sfx('frost_shatter');
      this.play(FX.crystal, { ...grow, to: 3, times: [150, 150, 150, 170], blend: true });
      await this.wait(620);
      c.face = 1;
      this.play(FX.crystal, { ...grow, from: 3, to: 4, times: [60, 190] });
      await this.wait(240);
      this.sfx('reveal_sr'); this.shake(9, 260);
      this.play(FX.crystal, { ...grow, w: grow.w * 1.2, h: grow.h * 1.16, from: 5, to: 7, times: [110, 120, 130] });
      this.play(FX.crystal, { ...grow, w: grow.w * 1.7, h: grow.h * 1.5, from: 6, to: 7, times: [150, 180], wait: 90, rot: 0.5 });
      await this.wait(360);
    } else if (r === 'SSR') {
      // Molten gold pours over the card and bursts as it turns.
      this.sfx('jelly_splat'); this.dark = 0.45;
      this.play(FX.gold, { ...pour, to: 3, times: [170, 170, 170, 200], blend: true });
      await this.wait(710);
      this.sfx('reveal_ssr');
      this.play(FX.gold, { ...pour, from: 3, to: 4, times: [200, 170] });
      void this.flip(c, 340); await this.wait(340);
      this.shake(13, 380);
      this.play(FX.gold, { ...pour, w: pour.w * 1.15, h: pour.h * 1.1, from: 5, to: 7, times: [140, 150, 200] });
      this.play(FX.gold, { ...pour, w: pour.w * 1.6, h: pour.h * 1.4, from: 5, to: 7, times: [110, 150, 220], wait: 70, flip: true });
      await this.wait(500);
      this.dark = 0;
    } else {
      // The screen goes dark, crimson lightning strikes the card, and the creature comes out and roars.
      this.dark = 0.93; c.edge = 0;
      await this.wait(100); this.sfx('pack_ur_pull'); await this.wait(550);
      this.play(FX.knot, { x, y, w: f.h * 0.95, h: f.h * 1.08, times: [260, 220, 180, 130] });
      await this.wait(1020);
      const foot = y + f.h * 0.5, bh = Math.max(foot + 40, f.h * 1.5), bw = bh * 0.36 * 1.15;
      this.play(FX.redbolt, { x, y: foot, w: bw, h: bh, ay: 0.975, times: [90, 60, 120, 100, 130] });
      this.play(FX.redbolt, { x: x - f.w * 0.42, y: foot + 8, w: bw * 0.6, h: bh, ay: 0.975, times: [70, 50, 80, 80, 90], wait: 150, flip: true });
      this.play(FX.redbolt, { x: x + f.w * 0.44, y: foot + 8, w: bw * 0.6, h: bh, ay: 0.975, times: [70, 50, 80, 80, 90], wait: 230 });
      await this.wait(90);
      this.sfx('pack_ur_strike'); this.sfx('reveal_ur');
      this.dark = 0.8; this.shake(26, 700);
      if (!this.skip) this.flash = 1;
      c.face = 1; c.edge = 1;
      this.play(FX.burst, { x, y: foot, w: f.w * 1.9, h: f.w * 2.06, ay: 0.74, times: [70, 80, 110, 120, 140, 180, 220, 220] });
      await this.climb(c);
      this.dark = 0;
    }
    c.face = 1;
    if (c.p.finish !== 'normal') {
      this.sfx('login_reward');
      [[-0.35, -0.3], [0.3, 0.05], [-0.1, 0.36]].forEach(([dx, dy], i) => this.play(FX.blue, { x: x + dx * f.w, y: y + dy * f.h, w: f.w * 0.6, h: f.w * 0.6, wait: i * 90, fps: 18 }));
    }
    // The living frame, as on the cards in the collection.
    if (r !== 'N') c.live = this.now;
    c.edge = r === 'N' ? 0 : 0.5;
  }

  /** Where the creature sits on the big card, how much it grows when it comes out, and the movement it roars with. */
  private comesOut(art: CardArt) {
    const { f, W } = this, layer = art.layers.find((l) => l.k === 'bug'), body = bodyOf(art);
    if (!layer) return null;
    const [lx, ly, lw] = layer.r, u = f.w / 720;
    return { layer, roar: body?.attack ?? body?.charge ?? body?.idle, size: lw * u, cx: f.x - f.w / 2 + (lx + lw / 2) * u, cy: f.y - f.h / 2 + (ly + lw / 2) * u, lim: Math.min(1.75, (W * 1.12) / (lw * u)) };
  }

  /** The creature comes out of its card, roars and goes back in. */
  private async climb(c: Card) {
    const { f } = this, out = c.art && this.comesOut(c.art);
    if (!out || this.skip) { await this.wait(600); return; }
    const { layer, roar, cx, cy, lim } = out, lw = layer.r[2], u = f.w / 720;
    const roarMs = Math.max(760, roar ? (roar.frames / roar.fps) * 1000 : 0), T = [420, 260, roarMs, 420], S = T[0] + T[1], E = S + roarMs, all = E + T[3];
    let roared = false;
    this.add(72, (pen, t) => {
      if (this.skip || t > all) return false;
      let q = 0, frame = -1;
      if (t < T[0]) q = 0;
      else if (t < S) q = out3((t - T[0]) / T[1]);
      else if (t < E) {
        q = 1; frame = roar ? Math.min(roar.frames - 1, Math.floor(((t - S) / roarMs) * roar.frames)) : -1;
        if (!roared) { roared = true; this.sfx('pack_ur_roar'); this.shake(20, 620); }
      } else q = 1 - in2((t - E) / T[3]);
      const size = lw * u * (1 + (lim - 1) * q), jit = t < T[0] ? Math.sin(t / 16) * 3 * (t / T[0]) : 0, at = { x: cx + jit, y: cy - q * f.h * 0.05 };
      if (frame >= 0 && roar && pen.ready(roar, size / (roar.scale ?? 1), size / (roar.scale ?? 1))) {
        const d = size / (roar.scale ?? 1);
        pen.frame(roar, frame, at, -d / 2, -size / 2 + (size - d) * GROUND, d, d);
      } else pen.image(layer.image, at, -size / 2, -size / 2, size, size);
    });
    await this.wait(all);
  }

  // ---------- what you got ----------
  private summary() {
    for (const i of this.items) i.dead = true;
    this.tweens = []; this.waits = []; this.onTap = null; this.tear = null;
    this.skip = false; this.dark = 0; this.darkNow = 0; this.flash = 0; this.said = ''; this.warming = false;
    this.phase = 'summary';
    const { W, H, all } = this, n = all.length;
    const list = this.list, many = n > MOST_AT_ONCE;
    const title = Math.max(18, Math.min(40, H * 0.06)), top = H * 0.03 + title * 1.5, bottom = H * 0.76, areaW = W * 0.94, areaH = bottom - top;
    // The number of columns that gives the largest cards.
    let cols = 1, cw = 0, tag = 0;
    for (let c = 1; c <= n; c++) {
      const rows = Math.ceil(n / c), words = Math.max(11.5, Math.min(22, (areaW / c) * 0.13)), w = Math.min((areaW / c) * 0.92, (areaH / rows - words * 1.5) * CARD_RATIO);
      if (w > cw) { cw = w; cols = c; tag = words; }
    }
    const rows = Math.ceil(n / cols), ch = cw / CARD_RATIO, cellW = Math.min(areaW / cols, cw * 1.12), cellH = areaH / rows;
    const kept = this.kept, god = this.packs.some((p) => p.god);
    this.add(10, (pen, t) => {
      pen.text(god ? 'A GOD PACK!' : `YOU GOT ${n} CARDS`, W / 2, H * 0.03, title, 1, '#f0c763', Math.min(1, t / 200));
      // A long list is laid out by the screen itself, as large cards in a list that scrolls.
      if (many) return;
      list.forEach((p, i) => {
        const q = Math.max(0, Math.min(1, (t - Math.min(i, 20) * 45) / 260));
        if (!q) return;
        const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols, col = i - row * cols;
        const x = W / 2 + (col - (inRow - 1) / 2) * cellW, y = top + row * cellH + ch / 2, s = 0.7 + 0.3 * out3(q), w = cw * s, h = ch * s, art = cardOf(p.creature);
        if (RANK[p.rarity] > 2) pen.image(EDGE[p.rarity], { x, y, alpha: q * 0.8 }, -w * 0.715, -h * 0.652, w * 1.43, h * 1.304);
        pen.image(art ? art.image : BACK, { x, y, alpha: q }, -w / 2, -h / 2, w, h);
        if (!art) this.unknown(pen, x, y, w, q);
        if (p.finish !== 'normal') pen.image(art ? art.image : BACK, { x, y, alpha: (0.13 + 0.09 * Math.sin(this.now / 260)) * q }, -w / 2, -h / 2, w, h, SHINE[p.finish] || FOIL[Math.floor(this.now / 170) % FOIL.length]);
        const grand = grandOf(p, art);
        if (grand === 'royal') pen.image(CROWN.image, { x, y: y - h / 2, alpha: q }, -w * 0.2, ((-w * 0.4) / CROWN.ratio) * 0.5, w * 0.4, (w * 0.4) / CROWN.ratio);
        const words = [grand === 'apex' ? 'APEX' : grand === 'royal' ? 'ROYAL' : '', p.fresh ? 'NEW' : p.copy ? `Copy ${p.copy}` : '', cw > 90 ? FINISH_WORD[p.finish] : ''].filter(Boolean).join(' · ');
        if (words) pen.text(words, x, y + ch / 2 + tag * 0.1, tag, 1, p.fresh || grand ? '#f0c763' : '#b9bdb8', q);
      });
      if (kept && !many) pen.text(`${kept} ${kept === 1 ? 'copy' : 'copies'} kept for evolving`, W / 2, bottom + tag * 0.4, Math.max(13, tag), 1, '#eceae4', Math.min(1, t / 400));
    });
    if (god || this.packs.some((p) => RANK[p.best] > 2)) playSfx('login_reward');
    this.changed();
  }
}
