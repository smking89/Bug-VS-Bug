// The reward shows: what flies across the screen when a player earns something, painted with the battlefield's pen.
// Nothing here pays anyone. give.ts pays first, then hands the list over; the totals on screen only count up to
// what was already paid, so a skipped or interrupted show never loses a reward.
// The numbers (how many coins fly, how long) are for the feel, not the amounts.
import type { ImageSourcePropType } from 'react-native';
import { CARDS, COIN, type Strip } from '../../art';
import { playQuiet, playSfx } from '../../audio/sfx';
import type { Pen } from '../pen';
import { BACK, BOX, COLOR, EDGE, FX, PACKS } from '../packs/art';

export type Currency = 'coins' | 'nectar' | 'crystals';
export type Reward = { type: Currency; n: number } | { type: 'pack'; kind: 'mini' | 'booster' | 'jumbo' | 'box' } | { type: 'card'; id: string };
export interface Job { list: Reward[]; /** Where it bursts from, in screen points. */ from: { x: number; y: number }; big: boolean; /** Each total before this job was paid. */ before: Partial<Record<Currency, number>> }

const ART = {
  drop: require('../../../assets/rewards/drop.webp'), crystal: require('../../../assets/rewards/crystal.webp'), jar: require('../../../assets/rewards/jar.webp'),
  rock: require('../../../assets/rewards/rock.webp'), crack: require('../../../assets/rewards/crack.webp'),
};
const SHEET = {
  shards: { sheet: require('../../../assets/rewards/shards.webp'), frames: 4, fps: 1 },
  rockbits: { sheet: require('../../../assets/rewards/rockbits.webp'), frames: 6, fps: 1 },
  star: { sheet: require('../../../assets/rewards/hit-star.webp'), frames: 8, fps: 22 },
  dust: { sheet: require('../../../assets/rewards/dust.webp'), frames: 8, fps: 18 },
  blue: FX.blue,
} satisfies Record<string, Strip>;
const ICON: Record<Currency, ImageSourcePropType> = { coins: COIN, nectar: ART.jar, crystals: ART.crystal };
const GOLD = '#ffd75a', CREAM = '#fff4d6';

const rnd = (a: number, b: number) => a + Math.random() * (b - a), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const backOut = (q: number) => 1 + 2.7 * (q - 1) ** 3 + 1.7 * (q - 1) ** 2, out3 = (q: number) => 1 - (1 - q) ** 3;
function split(n: number, k: number) { const out: number[] = []; let left = n; for (let i = 0; i < k; i++) { const a = i === k - 1 ? left : Math.max(1, Math.round(left / (k - i))); out.push(a); left -= a; } return out; }
const hex = (a: number) => Math.round(clamp(a, 0, 1) * 255).toString(16).padStart(2, '0');

interface Purse { type: Currency; shown: number; bumped: number; x: number; y: number }
/** One thing on screen. `draw` gets milliseconds since it started and since the last frame; false ends it. */
interface Part { at: number; z: number; draw: (pen: Pen, t: number, dt: number) => boolean | void }

export class Show {
  /** Nothing is moving: the screen can put the canvas away. */
  still = true;
  private now = 0; private dt = 0;
  private parts: Part[] = [];
  private purses: Purse[] = [];
  /** Sizes are laid out for a phone held upright, 360 points wide, and grow with the screen. */
  private k: number;
  constructor(private w: number, private h: number, private readonly onStill: () => void) { this.k = clamp(Math.min(w, h) / 360, 0.8, 2.2); }

  fit(w: number, h: number) { this.w = w; this.h = h; this.k = clamp(Math.min(w, h) / 360, 0.8, 2.2); this.place(); }
  tick(ms: number) { const d = Math.min(50, ms); this.now += d; this.dt += d; }

  play(job: Job) {
    if (this.still) { this.now = 0; this.parts = []; this.purses = []; }
    this.still = false;
    let lead = 0;
    for (const r of job.list) {
      if (r.type === 'pack' || r.type === 'card') { this.prize(r, job.from, job.big, lead); lead += 1500; continue; }
      if (r.n <= 0) continue;
      let purse = this.purses.find((p) => p.type === r.type);
      if (!purse) { purse = { type: r.type, shown: job.before[r.type] ?? 0, bumped: -1e9, x: 0, y: 0 }; this.purses.push(purse); this.place(); }
      (r.type === 'coins' ? this.coins : r.type === 'nectar' ? this.nectar : this.crystals).call(this, r.n, job.from, job.big, lead, purse);
      lead += job.big ? 1100 : 320;
    }
  }
  /** Everything still in the air lands at once. */
  skip() { this.parts = []; this.still = true; this.onStill(); }

  private place() {
    const gap = 118 * this.k, left = this.w / 2 - ((this.purses.length - 1) * gap) / 2;
    this.purses.forEach((p, i) => { p.x = left + i * gap - 26 * this.k; p.y = Math.max(46 * this.k, this.h * 0.11); });
  }
  private add(lead: number, z: number, draw: Part['draw']) { this.parts.push({ at: this.now + lead, z, draw }); this.parts.sort((a, b) => a.z - b.z); }
  private pay(p: Purse, n: number) { p.shown += n; p.bumped = this.now; }

  paint(pen: Pen) {
    const dt = this.dt;
    this.dt = 0;
    if (this.still) return;
    for (const p of this.parts.slice()) {
      const t = this.now - p.at;
      if (t < 0) continue;
      if (p.draw(pen, t, Math.min(dt, t + 1)) === false) this.parts.splice(this.parts.indexOf(p), 1);
    }
    const k = this.k;
    for (const p of this.purses) {
      const s = 1 + 0.28 * Math.max(0, 1 - (this.now - p.bumped) / 170), d = 46 * k * s;
      pen.image(ICON[p.type], { x: p.x, y: p.y }, -d / 2, -d / 2, d, d);
      pen.text(p.shown.toLocaleString('en-US'), p.x + 58 * k, p.y - 15 * k, 26 * k, 1, p.type === 'crystals' ? '#bfeaff' : p.type === 'nectar' ? '#ffd9a0' : GOLD, 1);
    }
    if (!this.parts.length) { this.still = true; this.onStill(); }
  }

  private spr(pen: Pen, src: ImageSourcePropType, x: number, y: number, w: number, ratio = 1, o: { rot?: number; sx?: number; sy?: number; a?: number } = {}) {
    const h = w / ratio;
    pen.image(src, { x, y, rot: o.rot, sx: o.sx, sy: o.sy, alpha: o.a }, -w / 2, -h / 2, w, h);
  }
  private cell(pen: Pen, s: Strip, n: number, x: number, y: number, w: number, o: { rot?: number; a?: number } = {}) {
    pen.frame(s, n, { x, y, rot: o.rot, alpha: o.a }, -w / 2, -w / 2, w, w);
  }
  /** A painted effect played once. */
  private burst(s: Strip, x: number, y: number, w: number, lead = 0, z = 12, rot = 0) {
    this.add(lead, z, (pen, t) => { const n = Math.floor((t / 1000) * s.fps); if (n >= s.frames) return false; this.cell(pen, s, n, x, y, w, { rot }); });
  }

  /** Coins burst out, hop on the ground, then stream up into the total. */
  private coins(n: number, src: { x: number; y: number }, big: boolean, lead: number, purse: Purse) {
    const k = this.k, count = Math.min(n, clamp(Math.round(5 + Math.sqrt(n) * 0.55), 6, big ? 30 : 16));
    const ps = split(n, count).map((amt, i) => ({ amt, x: src.x, y: src.y, vx: rnd(-200, 200) * k, vy: rnd(-540, -280) * k, floor: src.y + rnd(28, 66) * k, ph: rnd(0, 6.3), spin: rnd(9, 16), leave: (big ? 700 : 420) + i * (big ? 36 : 46), st: 0, hops: 0, t1: 0, x0: 0, y0: 0, dur: 0, cx: 0, cy: 0 }));
    let rang = false;
    this.burst(SHEET.star, src.x, src.y, 170 * k, lead, 9, -Math.PI / 2);
    this.add(lead, 10, (pen, t, ms) => {
      if (!rang) { rang = true; playSfx('coin_gain'); }
      const d = ms / 1000, dst = purse;
      let alive = 0;
      for (const p of ps) {
        if (p.st === 2) continue;
        alive++;
        let sc = 1;
        if (p.st === 0) {
          p.vy += 1800 * k * d; p.x += p.vx * d; p.y += p.vy * d;
          if (p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -0.42; p.vx *= 0.55; p.hops++; }
          if (t >= p.leave) { p.st = 1; p.t1 = t; p.x0 = p.x; p.y0 = p.y; p.dur = rnd(380, 470); p.cx = (p.x + dst.x) / 2 + rnd(-110, 110) * k; p.cy = Math.min(p.y, dst.y) + rnd(-10, 70) * k; }
        } else {
          const q = Math.min(1, (t - p.t1) / p.dur), e = q * q, m = 1 - e;
          p.x = m * m * p.x0 + 2 * m * e * p.cx + e * e * dst.x; p.y = m * m * p.y0 + 2 * m * e * p.cy + e * e * dst.y; sc = 1 - 0.4 * e;
          if (q >= 1) { p.st = 2; this.pay(purse, p.amt); playQuiet('coin_gain'); continue; }
        }
        this.spr(pen, COIN, p.x, p.y, 34 * k * sc, 1, { sx: Math.max(0.14, Math.abs(Math.cos(p.ph + (t / 1000) * p.spin))) });
      }
      if (!alive) return false;
    });
  }

  /** Nectar drops splash out, land and wobble, then spiral into the jar. */
  private nectar(n: number, src: { x: number; y: number }, big: boolean, lead: number, purse: Purse) {
    const k = this.k, count = Math.min(n, clamp(Math.round(6 + Math.sqrt(n) * 0.7), 8, big ? 26 : 16)), R = 73 / 96;
    const bits: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    const ps = split(n, count).map((amt, i) => ({ amt, x: src.x, y: src.y, vx: rnd(-220, 220) * k, vy: rnd(-580, -320) * k, floor: src.y + rnd(30, 72) * k, w: rnd(15, 21) * k, leave: (big ? 950 : 640) + i * 42, st: 0, hit: 0, t1: 0, x0: 0, y0: 0, dur: 0, side: 1 }));
    let rang = false, landed = 0;
    this.add(lead, 10, (pen, t, ms) => {
      if (!rang) { rang = true; playSfx('nectar_collect_2'); }
      const d = ms / 1000, dst = purse;
      let alive = 0;
      for (const b of bits) { b.vy += 1500 * k * d; b.x += b.vx * d; b.y += b.vy * d; b.life -= d; if (b.life > 0) this.spr(pen, ART.drop, b.x, b.y, 8 * k, R, { a: b.life * 3 }); }
      for (const p of ps) {
        if (p.st === 3) continue;
        alive++;
        if (p.st === 0) {
          p.vy += 1500 * k * d; p.x += p.vx * d; p.y += p.vy * d;
          if (p.y > p.floor && p.vy > 0) { p.st = 1; p.y = p.floor; p.hit = t; for (let j = 0; j < 2; j++) bits.push({ x: p.x, y: p.y, vx: rnd(-120, 120) * k, vy: rnd(-300, -160) * k, life: 0.35 }); }
          else this.spr(pen, ART.drop, p.x, p.y, p.w, R, { rot: Math.atan2(p.vy, p.vx) - Math.PI / 2, sy: 1 + Math.hypot(p.vx, p.vy) / (2600 * k) });
        }
        if (p.st === 1) {
          // A squashed drop that wobbles where it fell.
          const q = Math.exp(-(t - p.hit) / 160) * Math.cos((t - p.hit) / 45);
          this.spr(pen, ART.drop, p.x, p.y, p.w, R, { sx: 1.35 + 0.35 * q, sy: 0.6 - 0.25 * q });
          if (t >= p.leave) { p.st = 2; p.t1 = t; p.x0 = p.x; p.y0 = p.y; p.dur = rnd(400, 480); p.side = Math.random() < 0.5 ? -1 : 1; }
        } else if (p.st === 2) {
          const q = Math.min(1, (t - p.t1) / p.dur), e = q * q * q, dx = dst.x - p.x0, dy = dst.y - p.y0, len = Math.hypot(dx, dy) || 1, sw = Math.sin(q * Math.PI * 2.2) * 46 * k * (1 - q) * p.side;
          const x = p.x0 + dx * e - (dy / len) * sw, y = p.y0 + dy * e + (dx / len) * sw, rot = Math.atan2(y - p.y, x - p.x) - Math.PI / 2;
          // A short tail behind it.
          for (let j = 1; j <= 2; j++) this.spr(pen, ART.drop, x - (x - p.x) * j * 1.4, y - (y - p.y) * j * 1.4, p.w * (0.75 - j * 0.15), R, { rot, a: 0.5 - j * 0.15 });
          p.x = x; p.y = y;
          this.spr(pen, ART.drop, x, y, p.w * (1 - 0.35 * e), R, { rot, sy: 1.3 });
          if (q >= 1) { p.st = 3; this.pay(purse, p.amt); playQuiet(['nectar_collect', 'nectar_collect_2', 'nectar_collect_3'][landed++ % 3]); }
        }
      }
      if (!alive) return false;
    });
  }

  /** A rock shakes, cracks and bursts; the crystals shoot up and dash to the total with sparks behind them. */
  private crystals(n: number, src: { x: number; y: number }, big: boolean, lead: number, purse: Purse) {
    const k = this.k, count = Math.min(n, clamp(Math.round(4 + Math.sqrt(n) * 1.1), 5, big ? 18 : 12));
    const T1 = big ? 950 : 600, rock = { x: src.x, y: src.y + 18 * k };
    const sparks: { x: number; y: number; life: number; r: number }[] = [], bits: { i: number; x: number; y: number; vx: number; vy: number; rot: number; vr: number; life: number }[] = [];
    const ps = split(n, count).map((amt, i) => ({ amt, i: i % 4, x: rock.x, y: rock.y, vx: rnd(-150, 150) * k, vy: rnd(-860, -520) * k, w: rnd(22, 30) * k, rot: rnd(0, 6.3), vr: rnd(-9, 9), leave: T1 + 430 + i * 55, st: 0, last: 0, t1: 0, x0: 0, y0: 0, dur: 0, cx: 0, cy: 0 }));
    let rang = false, burst = false;
    this.add(lead, 10, (pen, t, ms) => {
      if (!rang) { rang = true; playSfx('place_bug'); }
      const d = ms / 1000, dst = purse;
      if (t < T1) {
        const q = t / T1, amp = (1 + 5 * q * q) * k, pop = backOut(Math.min(1, t / 200));
        const x = rock.x + Math.sin(t * 0.085) * amp, y = rock.y + Math.cos(t * 0.11) * amp * 0.5;
        this.spr(pen, ART.rock, x, y, 104 * k * pop, 1, { rot: Math.sin(t * 0.06) * 0.03 * amp });
        this.spr(pen, ART.crack, x, y, 120 * k * pop, 512 / 239, { rot: -0.5, a: Math.min(1, q * q * 1.2) });
        return;
      }
      if (!burst) {
        burst = true;
        playSfx('boulder_crush'); playSfx('frost_shatter');
        this.burst(SHEET.dust, rock.x, rock.y, 190 * k, 0, 4); this.burst(SHEET.blue, rock.x, rock.y - 10 * k, 230 * k);
        for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28 + rnd(-0.3, 0.3); bits.push({ i, x: rock.x, y: rock.y, vx: Math.cos(a) * rnd(160, 320) * k, vy: (Math.sin(a) * rnd(160, 320) - 220) * k, rot: rnd(0, 6), vr: rnd(-10, 10), life: 0.75 }); }
      }
      let alive = 0;
      for (const b of bits) { b.vy += 1500 * k * d; b.x += b.vx * d; b.y += b.vy * d; b.rot += b.vr * d; b.life -= d; if (b.life > 0) this.cell(pen, SHEET.rockbits, b.i, b.x, b.y, 44 * k, { rot: b.rot, a: b.life * 2.5 }); }
      for (const q of sparks) { q.life -= d; if (q.life > 0) this.cell(pen, SHEET.blue, 0, q.x, q.y, ((30 * q.life) / 0.28 + 6) * k, { a: q.life / 0.28, rot: q.r }); }
      for (const p of ps) {
        if (p.st === 2) continue;
        alive++;
        if (p.st === 0) {
          const drag = Math.exp(-3.4 * d);
          p.vx *= drag; p.vy = p.vy * drag + 90 * k * d; p.x += p.vx * d; p.y += p.vy * d; p.rot += p.vr * d; p.vr *= drag;
          if (t - p.last > 70) { p.last = t; sparks.push({ x: p.x, y: p.y, life: 0.22, r: rnd(0, 3) }); }
          if (t >= p.leave) { p.st = 1; p.t1 = t; p.x0 = p.x; p.y0 = p.y; p.dur = rnd(280, 340); p.cx = (p.x + dst.x) / 2 + rnd(-60, 60) * k; p.cy = Math.min(p.y, dst.y) - rnd(0, 40) * k; }
        } else {
          const q = Math.min(1, (t - p.t1) / p.dur), e = q * q, m = 1 - e, px = p.x, py = p.y;
          p.x = m * m * p.x0 + 2 * m * e * p.cx + e * e * dst.x; p.y = m * m * p.y0 + 2 * m * e * p.cy + e * e * dst.y; p.rot = Math.atan2(p.y - py, p.x - px) + 0.6;
          if (t - p.last > 26) { p.last = t; sparks.push({ x: p.x + rnd(-4, 4) * k, y: p.y + rnd(-4, 4) * k, life: 0.28, r: rnd(0, 3) }); }
          if (q >= 1) { p.st = 2; this.pay(purse, p.amt); playQuiet('diamond_gain'); this.burst(SHEET.blue, dst.x, dst.y, 80 * k); continue; }
        }
        this.cell(pen, SHEET.shards, p.i, p.x, p.y, p.w, { rot: p.rot });
      }
      for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life <= 0) sparks.splice(i, 1);
      if (!alive && !sparks.length) return false;
    });
  }

  /** A pack or a card spins in, glows in its rarity's color, is named, then drops away to the collection. */
  private prize(r: Extract<Reward, { type: 'pack' | 'card' }>, src: { x: number; y: number }, big: boolean, lead: number) {
    const k = this.k, card = r.type === 'card' ? CARDS.find((c) => c.id === r.id && c.stage === 1) ?? CARDS.find((c) => c.id === r.id) : undefined;
    if (r.type === 'card' && !card) return;
    const box = r.type === 'pack' && r.kind === 'box', pack = r.type === 'pack' && r.kind !== 'box' ? PACKS[r.kind] : null;
    const img: ImageSourcePropType = card ? card.image : box ? BOX.box : pack!.body, ratio = card ? 720 / 1020 : box ? BOX.ratio : pack!.ratio;
    const rar = card ? card.rarity : box ? 'UR' : 'SSR';
    const label = r.type === 'card' ? 'NEW CARD' : box ? 'BOOSTER BOX' : `${r.kind.toUpperCase()} PACK`, name = card ? card.name.toUpperCase() : '';
    const w = (box ? Math.min(this.w * 0.78, 340 * k) : Math.min(this.w * 0.52, 220 * k)) * (pack ? 0.8 : 1);
    const IN = 560, HOLD = (big ? 1000 : 720) + (card ? ({ SSR: 250, UR: 500 } as Record<string, number>)[rar] ?? 0 : 0), OUT = 400;
    let rang = 0;
    this.add(lead, 20, (pen, t) => {
      const c = { x: this.w / 2, y: this.h * 0.45 }, dst = { x: this.w / 2, y: this.h + w };
      if (!rang) { rang = 1; playSfx('pack_flip'); }
      let x: number, y: number, sc: number, sx = 1, back = false, dim = 1, rot = 0;
      if (t < IN) { const q = t / IN, e = out3(q), cs = Math.cos((1 - e) * Math.PI * 3); x = src.x + (c.x - src.x) * e; y = src.y + (c.y - src.y) * e; sc = 0.15 + 0.85 * backOut(q); back = !!card && cs < 0; sx = Math.max(0.06, Math.abs(cs)); dim = q; }
      else if (t < IN + HOLD) { const q = (t - IN) / HOLD; x = c.x; y = c.y + Math.sin(q * Math.PI * 2) * 5 * k; sc = 1 + 0.06 * Math.exp(-(t - IN) / 90); }
      else { const q = Math.min(1, (t - IN - HOLD) / OUT), e = q * q; x = c.x + (dst.x - c.x) * e; y = c.y + (dst.y - c.y) * e - Math.sin(q * Math.PI) * 40 * k; sc = 1 - 0.5 * e; dim = 1 - q; rot = q * 0.5; if (q >= 1) return false; }
      pen.box(-40, -40, this.w + 80, this.h + 80, 0, `#050303${hex(0.62 * dim)}`);
      if (t >= IN - 60 && rang < 2) { rang = 2; playSfx(card ? `reveal_${rar.toLowerCase()}` : 'powerup_earned'); this.burst(SHEET.blue, c.x, c.y, w * 2); }
      if (t > IN * 0.7 && !box) this.spr(pen, EDGE[rar], x, y, w * 1.43 * sc, 400 / 516, { a: (0.65 + 0.35 * Math.sin(t / 130)) * Math.min(1, (t - IN * 0.7) / 200) * dim });
      this.spr(pen, back ? BACK : img, x, y, w * sc, back ? 720 / 1020 : ratio, { sx, rot });
      if (t >= IN && t < IN + HOLD) {
        const a = Math.min(1, (t - IN) / 150), ty = c.y + w / ratio / 2 + 10 * k;
        pen.text(label, c.x, ty, 26 * k, 1, card ? COLOR[rar] : GOLD, a);
        if (name) pen.text(name, c.x, ty + 30 * k, 20 * k, 1, CREAM, a);
      }
    });
  }
}
