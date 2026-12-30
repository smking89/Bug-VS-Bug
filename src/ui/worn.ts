// Draws a bug's weapon and armor on it, following its movement frame by frame.
import type { Art, Pose } from '../art';
import { type Gear, kindOf, type Worn } from '../game/gear';
import { type Dressed, type Fame, skinFrame } from '../game/gearskins';
import { GEAR_ART, GEAR_AT } from '../gear.generated';
import { GEAR_SKIN_ART } from '../gearskins.generated';
import type { Pen, Place } from './pen';
import { frameOf, GROUND } from './Sprite';

type Held = 'weapon' | 'weapon2' | 'weapon3' | 'head' | 'shell' | 'shield';
const read: Record<string, Partial<Record<Pose, Partial<Record<Held, number[]>>>> | null> = {};
const placesOf = (form: string) => (read[form] !== undefined ? read[form] : (read[form] = GEAR_AT[form] ? JSON.parse(GEAR_AT[form]) : null));
const heldAt = (g: Gear): Held => { const k = kindOf(g); return k === 'helmet' ? 'head' : k === 'shell' || k === 'shield' ? k : 'weapon'; };

/** The skins on the player's items, and what the ones that change need to know. */
export interface Dress { skins: Dressed; now: number; night: boolean; fame?: Fame }
/** Call right after the bug, with the same clock, size and place. `form` is its painted form, like "spitter-2". */
export function wornGear(pen: Pen, form: string, art: Art, pose: Pose, clock: number, size: number, at: Place, b: number, gear: Worn | undefined, foe = false, once = false, /** The second and third weapon, strapped to the back: call before the bug is drawn. */ back = false, dress?: Dress) {
  if (!gear || (back && !gear.weapon2 && !gear.weapon3)) return;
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
  const first = gear.weapon ?? gear.weapon2 ?? gear.weapon3, extra = [gear.weapon && gear.weapon2, (gear.weapon || gear.weapon2) && gear.weapon3];
  for (const [i, g] of (back ? extra : [gear.armor, first]).entries()) {
    const list = g && spots[back ? (i ? 'weapon3' : 'weapon2') : heldAt(g)];
    // A skin that moves in its own way has no places marked.
    if (!list || list.length !== strip.frames * 4) continue;
    const [x, y, turn, wide] = list.slice(n * 4, n * 4 + 4);
    const art = GEAR_ART[g], w = (wide / 1000) * d, h = w * art.tall;
    const px = (x / 1000 - 0.5) * d * sx, py = (b + (size - d) * GROUND + (y / 1000) * d) * sy;
    const spot: Place = { ...at, x: at.x + px * Math.cos(r) - py * Math.sin(r), y: at.y + px * Math.sin(r) + py * Math.cos(r), rot: r + (Math.sign(sx) * turn * Math.PI) / 180, sx: foe ? -sx : sx, sy };
    const skin = dress?.skins[kindOf(g)], sheet = skin && GEAR_SKIN_ART[`${skin}-${kindOf(g)}`];
    if (sheet) {
      const fw = w * sheet.wide, fh = fw * sheet.tall;
      if (pen.ready(sheet, fw, fh)) { pen.frame(sheet, skinFrame(skin, sheet.frames, dress.now, dress.night, dress.fame), spot, -fw / 2, -fh / 2, fw, fh); continue; }
    }
    pen.image(art.image, spot, -w / 2, -h / 2, w, h);
  }
}
