// The lawn, its grass and the weather on a phone's canvas, painted with the bugs in one go. As separate views
// they were rebuilt many times a second in a battle, and that made phones lag. Browsers use Lawn.tsx and Field.tsx.
import type { ImageSourcePropType } from 'react-native';
import type { SkCanvas, SkImage, SkPaint, SkShader } from '@shopify/react-native-skia';
import { BLADES, BOARD_ART, DIRT, FIREFLIES, GUST, LAWN, SKY } from '../art';
import { COLS, LANES } from '../game/data';
import type { Battle } from '../game/engine';
import type { BoardId } from '../game/shop';
import type { Quality } from '../quality';
import type { SheetFor, SkiaApi } from './skiaPen';
import type { Stage } from './stage';
import { FADE, WIND } from './wind';

/** What the lawn needs to know of a battle. */
export type Field = Pick<Battle, 'time' | 'weather' | 'open' | 'isOpen' | 'ground'>;
export interface Scene { battle: Field; board: BoardId | null; night: boolean; quality: Quality }

/** Skia's own numbers for these. */
const SRC_IN = 5, LINEAR = 1, NONE = 0, CLAMP = 0, REPEAT = 1, INTERSECT = 1;
type Side = 'free' | 'blue' | 'red';

export class GroundPainter {
  private readonly paint: SkPaint;
  private readonly tint: SkPaint;
  private readonly images = new Map<string, { pic: SkImage; at: string; shader: SkShader }>();
  private readonly fades = new Map<string, { of: SkShader; at: string; shader: SkShader }>();
  constructor(private readonly Skia: SkiaApi, private readonly sheetFor: SheetFor, private readonly sharp: number) {
    this.paint = Skia.Paint();
    this.tint = Skia.Paint();
    this.tint.setColor(new Float32Array([7 / 255, 20 / 255, 51 / 255, 0x70 / 255]) as never);
  }

  /** A picture drawn w by h points with its corner at 0, 0, for filling shapes with. */
  private fill(name: string, src: ImageSourcePropType, w: number, h: number, repeat: boolean): SkShader | null {
    const sheet = this.sheetFor(src, 1, 1, w * this.sharp, h * this.sharp);
    if (!sheet?.pic) return null;
    const at = `${w}x${h}`, old = this.images.get(name);
    if (old?.pic === sheet.pic && old.at === at) return old.shader;
    // On a phone scale() changes the matrix and returns nothing, so it can't be chained.
    const m = this.Skia.Matrix();
    m.scale(w / sheet.fw, h / sheet.fh);
    const mode = repeat ? REPEAT : CLAMP;
    const shader = sheet.pic.makeShaderOptions(mode, mode, LINEAR, NONE, m);
    this.images.set(name, { pic: sheet.pic, at, shader });
    return shader;
  }
  /** The same picture fading out around the border between two sides. */
  private fading(name: string, of: SkShader, from: number, to: number): SkShader {
    const at = `${from}>${to}`, old = this.fades.get(name);
    if (old?.of === of && old.at === at) return old.shader;
    const { Skia } = this;
    const mask = Skia.Shader.MakeLinearGradient({ x: from, y: 0 }, { x: to, y: 0 }, [new Float32Array([1, 1, 1, 1]), new Float32Array([1, 1, 1, 0])] as never, null, CLAMP);
    const shader = Skia.Shader.MakeBlend(SRC_IN, mask, of);
    this.fades.set(name, { of, at, shader });
    return shader;
  }
  private rect(c: SkCanvas, shader: SkShader, alpha: number, x: number, y: number, width: number, height: number) {
    if (width <= 0 || height <= 0) return;
    this.paint.setShader(shader);
    this.paint.setAlphaf(alpha);
    c.drawRect({ x, y, width, height }, this.paint);
  }

  /** Everything under the bugs. */
  under(c: SkCanvas, s: Stage, { battle, board, night, quality }: Scene) {
    const { u, lawn, up } = s, row = lawn.row * u, cell = lawn.cell * u, W = cell * COLS, H = row * LANES, t = battle.time;
    const art = board ? BOARD_ART[board] : { free: LAWN.green, blue: LAWN.blue, red: LAWN.red, blades: BLADES.green };
    const [lean, seconds] = WIND[battle.weather];
    const lawnOf = (side: Side) => this.fill(`${side}${board}`, art[side], W, H, false);
    const free = lawnOf('free');
    c.save();
    c.translate(lawn.x * u, lawn.y * u);
    c.clipRect({ x: 0, y: 0, width: up ? H : W, height: up ? W : H }, INTERSECT, false);
    // Upright, the whole ground is turned so that its lanes run up the screen.
    if (up) { c.save(); c.translate(0, W); c.rotate(-90, 0, 0); }
    if (free) this.rect(c, free, 1, 0, 0, W, H);
    // Lanes that aren't in play yet are bare earth.
    const dirt = battle.open < LANES ? this.fill('dirt', DIRT, W, H, false) : null;
    if (dirt) for (let lane = 0; lane < LANES; lane++) if (!battle.isOpen(lane)) this.rect(c, dirt, 1, 0, lane * row, W, row);
    battle.ground.forEach(({ front, heat }, lane) => {
      if (heat <= 0.02 || !battle.isOpen(lane)) return;
      // Whole points are fine enough, and keep the same shader for a while.
      const at = Math.round(front * cell), half = (FADE * cell) / 2;
      const blue = at > -half ? lawnOf('blue') : null, red = at < W + half ? lawnOf('red') : null;
      if (blue) this.rect(c, this.fading(`b${lane}`, blue, at - half, at + half), heat, 0, lane * row, Math.min(W, at + half), row);
      if (red) this.rect(c, this.fading(`r${lane}`, red, at + half, at - half), heat, Math.max(0, at - half), lane * row, W, row);
    });
    if (up) c.restore();
    const h = up ? cell * 0.3 : row * 0.34, tile = h * 8;
    const grass = (name: string, src: ImageSourcePropType | null | undefined) => (src ? this.fill(`${name}-blades${name === 'free' ? board : ''}`, src, tile, h, true) : null);
    const green = grass('free', art.blades), blue = grass('blue', BLADES.blue), red = grass('red', BLADES.red);
    if (up) this.uprightGrass(c, s, battle, { green, blue, red }, h, lean, seconds, quality);
    else for (let i = 0; i < LANES * 2; i++) {
      if (quality !== 'high' && !(i % 2)) continue;
      const lane = i >> 1;
      if (!battle.isOpen(lane)) continue;
      const { front, heat } = battle.ground[lane], dim = i % 2 ? 1 : 0.7;
      // Leans to and fro about its roots, every row in its own time.
      const beat = seconds * 0.5 * (1 + ((i * 2 + lane) % 3) * 0.23), swing = quality === 'low' ? 0 : lean * (0.45 - 1.45 * (0.5 - 0.5 * Math.cos((t / beat) * Math.PI + i)));
      const shift = (((i * 37) % 100) / 100) * tile, at = Math.max(0, Math.min(W, front * (cell)));
      c.save();
      c.translate(-shift, row * (lane + (i % 2 ? 0.95 : 0.52)));
      if (swing) c.skew(Math.tan((swing * Math.PI) / 180), 0);
      c.translate(0, -h);
      if (green && heat < 0.98) this.rect(c, green, dim, shift, 0, W, h);
      if (blue && heat > 0.02) this.rect(c, blue, dim * heat, shift, 0, at, h);
      if (red && heat > 0.02) this.rect(c, red, dim * heat, shift + at, 0, W - at, h);
      c.restore();
    }
    if (quality === 'high') {
      const wide = up ? H : W, tall = up ? W : H, gust = this.fill('gust', GUST, wide * 0.4, tall, false);
      if (gust) {
        c.save();
        c.translate(-wide * 0.5 + ((t / (seconds * 2.2)) % 1) * wide * 2.1, 0);
        c.skew(Math.tan(-Math.PI / 10), 0);
        this.rect(c, gust, 0.3, 0, 0, wide * 0.4, tall);
        c.restore();
      }
    }
    if (night) c.drawRect({ x: 0, y: 0, width: up ? H : W, height: up ? W : H }, this.tint);
    c.restore();
  }

  /** Blades stand up whichever way the lanes run, so upright they are planted in rows of tiles. */
  private uprightGrass(c: SkCanvas, s: Stage, battle: Field, blades: Record<'green' | 'blue' | 'red', SkShader | null>, h: number, lean: number, seconds: number, quality: Quality) {
    const row = s.lawn.row * s.u, cell = s.lawn.cell * s.u, tile = h * 8, t = battle.time;
    for (let i = 0; i < COLS * 2; i++) {
      if (quality !== 'high' && !(i % 2)) continue;
      const deep = (i >> 1) + (i % 2 ? 0.95 : 0.52), at = COLS - deep, dim = i % 2 ? 1 : 0.7;
      const beat = seconds * 0.5 * (1 + ((i * 2) % 3) * 0.23), swing = quality === 'low' ? 0 : lean * (0.45 - 1.45 * (0.5 - 0.5 * Math.cos((t / beat) * Math.PI + i)));
      const shift = (((i * 37) % 100) / 100) * tile;
      c.save();
      c.translate(-shift, cell * deep);
      if (swing) c.skew(Math.tan((swing * Math.PI) / 180), 0);
      c.translate(0, -h);
      for (let lane = 0; lane < LANES; lane++) {
        if (!battle.isOpen(lane)) continue;
        const { front, heat } = battle.ground[lane], x = shift + lane * row, held = at < front ? blades.blue : blades.red;
        if (blades.green && heat < 0.98) this.rect(c, blades.green, dim, x, 0, row, h);
        if (held && heat > 0.02) this.rect(c, held, dim * heat, x, 0, row, h);
      }
      c.restore();
    }
  }

  /** The weather over the bugs: repeating pictures that slide past. */
  over(c: SkCanvas, s: Stage, { battle, night, quality }: Scene) {
    const { u, lawn } = s, W = lawn.w * u, H = lawn.h * u, tile = Math.round(520 * u), t = battle.time;
    const layers = (night ? [...SKY[battle.weather], { sheet: FIREFLIES, dx: 0.02, dy: -0.03, opacity: 0.9 }] : SKY[battle.weather]).slice(0, quality === 'low' ? 1 : quality === 'medium' ? 2 : 9);
    if (!layers.length) return;
    c.save();
    c.translate(lawn.x * u, lawn.y * u);
    c.clipRect({ x: 0, y: 0, width: W, height: H }, INTERSECT, false);
    for (const [i, l] of layers.entries()) {
      const sky = this.fill(`${battle.weather}${i}${l.sheet === FIREFLIES ? 'f' : ''}`, l.sheet, tile, tile, true);
      if (!sky) continue;
      const x = ((((t * l.dx) % 1) + 1) % 1) * tile, y = ((((t * l.dy) % 1) + 1) % 1) * tile;
      c.save();
      c.translate(x - tile, y - tile);
      this.rect(c, sky, l.opacity, tile - x, tile - y, W, H);
      c.restore();
    }
    c.restore();
  }
}
