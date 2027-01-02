// Draws a bug's weapon and armor on it, following its movement frame by frame.
import type { Art, Pose } from '../art';
import { ARMS, type Gear, kindOf, PLATES, type Worn } from '../game/gear';
import { type Dressed, type Fame, skinFrame } from '../game/gearskins';
import { GEAR_ART, GEAR_AT } from '../gear.generated';
import { GEAR_SKIN_ART } from '../gearskins.generated';
import type { Pen, Place } from './pen';
import { frameOf, GROUND } from './Sprite';

type Held = 'weapon' | 'weapon2' | 'weapon3' | 'weapon4' | 'head' | 'shell' | 'shield';
const read: Record<string, Partial<Record<Pose, Partial<Record<Held, number[]>>>> | null> = {};
type Spots = Partial<Record<Held, number[]>>;
/** The Apex Guardians share one build: where they carry things standing and charging, in thousandths, and how they bob. */
const APEX: Partial<Record<Pose, Spots>> = {
  idle: { shell: [330, 480, -28, 330], head: [640, 440, 18, 250], shield: [430, 640, 0, 190], weapon: [640, 640, -8, 340], weapon2: [330, 330, -125, 290], weapon3: [470, 300, -62, 290], weapon4: [395, 290, -94, 290] },
  charge: { shell: [330, 500, -12, 350], head: [650, 560, 24, 260], shield: [450, 680, 8, 200], weapon: [680, 720, 4, 360], weapon2: [330, 350, -120, 300], weapon3: [490, 340, -56, 300], weapon4: [405, 320, -88, 300] },
};
const BOB = { idle: [0, -6, -10, -6, 0, 5, 8, 5], charge: [0, -16, -6, 6, 0, -14, -4, 6] };
/** Where a form carries things. The fourth weapon crosses between the two on its back. */
function placesOf(form: string) {
  if (read[form] !== undefined) return read[form];
  if (form === 'apex') return (read.apex = Object.fromEntries(Object.entries(APEX).map(([pose, spots]) => [pose, Object.fromEntries(Object.entries(spots).map(([k, [x, y, a, w]]) => [k, BOB[pose as 'idle' | 'charge'].flatMap((b) => [x, y + b, a, w])]))])));
  const all: Partial<Record<Pose, Spots>> | null = GEAR_AT[form] ? JSON.parse(GEAR_AT[form]) : null;
  for (const s of Object.values(all ?? {})) if (s.weapon2 && s.weapon3) {
    const { weapon2: a, weapon3: b } = s;
    s.weapon4 = a.map((v, i) => { const mid = (v + b[i]) / 2; return i % 4 === 1 ? mid - a[i + 2] * 0.22 : mid; });
  }
  return (read[form] = all);
}
const heldAt = (g: Gear): 'weapon' | 'head' | 'shell' | 'shield' => { const k = kindOf(g); return k === 'helmet' ? 'head' : k === 'shell' || k === 'shield' ? k : 'weapon'; };

/** The skins on the player's items, and what the ones that change need to know. */
export interface Dress { skins: Dressed; now: number; night: boolean; fame?: Fame }
/** Call right after the bug, with the same clock, size and place. `form` is its painted form, like "spitter-2". */
export function wornGear(pen: Pen, form: string, art: Art, pose: Pose, clock: number, size: number, at: Place, b: number, gear: Worn | undefined, foe = false, once = false, /** The other weapons, strapped to the back: call before the bug is drawn. */ back = false, dress?: Dress) {
  if (!gear) return;
  // The first weapon is in front, the others on the back.
  const arms = ARMS.flatMap((x) => gear[x] ?? []);
  if (back && arms.length < 2) return;
  let strip = art[pose], spots = placesOf(form)?.[pose];
  if (!strip || !spots) return;
  let d = Math.round(size / (strip.scale ?? 1)), n = frameOf(strip, clock, once);
  // Until its moving picture is there the bug stands still, as in the first frame.
  if (!pen.ready(strip, d, d)) {
    const rest = art.idle ?? art.walk, there = placesOf(form)?.[art.idle ? 'idle' : 'walk'];
    if (!rest || !there) return;
    strip = rest; spots = there; n = 0; d = Math.round(size / (rest.scale ?? 1));
  }
  const sx = at.sx ?? 1, sy = at.sy ?? 1, r = at.rot ?? 0;
  // Two pieces of armor of one kind sit in the same place: the better-placed first one shows.
  const plates = PLATES.flatMap((x) => gear[x] ?? []).filter((g, i, all) => !i || heldAt(g) !== heldAt(all[0]));
  const load: [Gear, Held][] = back ? arms.slice(1).map((g, i) => [g, (['weapon2', 'weapon3', 'weapon4'] as const)[i]]) : [...plates, ...arms.slice(0, 1)].map((g) => [g, heldAt(g)]);
  for (const [g, held] of load) {
    const list = spots[held];
    // A skin that moves in its own way has no places marked.
    if (!list || list.length !== strip.frames * 4) continue;
    const [x, y, turn, wide] = list.slice(n * 4, n * 4 + 4);
    const w = (wide / 1000) * d;
    const px = (x / 1000 - 0.5) * d * sx, py = (b + (size - d) * GROUND + (y / 1000) * d) * sy;
    const spot: Place = { ...at, x: at.x + px * Math.cos(r) - py * Math.sin(r), y: at.y + px * Math.sin(r) + py * Math.cos(r), rot: r + (Math.sign(sx) * turn * Math.PI) / 180, sx: foe ? -sx : sx, sy };
    item(pen, g, spot, w, dress);
  }
}
/** A weapon or a piece of armor by itself, in its skin, around a point. */
export function item(pen: Pen, g: Gear, spot: Place, w: number, dress?: Dress) {
  const art = GEAR_ART[g], h = w * art.tall, skin = dress?.skins[kindOf(g)], sheet = skin && GEAR_SKIN_ART[`${skin}-${kindOf(g)}`];
  if (sheet) {
    const fw = w * sheet.wide, fh = fw * sheet.tall;
    if (pen.ready(sheet, fw, fh)) { pen.frame(sheet, skinFrame(skin, sheet.frames, dress.now, dress.night, dress.fame), spot, -fw / 2, -fh / 2, fw, fh); return; }
  }
  pen.image(art.image, spot, -w / 2, -h / 2, w, h);
}
