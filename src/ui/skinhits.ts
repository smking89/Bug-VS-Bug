// What a worn skin adds to a hit: its own flash and sound, and a cheer when an evolving one grows.
import type { BurstId } from '../art';
import { playSfx } from '../audio/sfx';
import type { BugId, UnitId } from '../game/data';
import { ARM, type ArmKind } from '../game/arms';
import { type Gear, kindOf, SLOTS, tierOf, type Worn } from '../game/gear';
import { GEAR_SKINS, stageOf } from '../game/gearskins';
import { SKINS } from '../game/shop';
import { getSave } from '../save';
import type { Fx } from './fx';

let heard = 0, flashed = 0;
type Me = { beaten?: number; lane: number; x: number; gear?: Worn } | undefined;
const wornSkins = (gear?: Worn) => { const { dressed } = getSave(); return [...new Set(SLOTS.flatMap((s) => (gear?.[s] ? dressed[kindOf(gear[s]!)] ?? [] : [])))].map((id) => GEAR_SKINS[id]); };
/** An evolving skin has just grown. */
function cheer(gear: Worn | undefined, me: Me, at: number, add: (f: Fx) => void) {
  const s = me && wornSkins(gear).find((s) => s.at?.includes(me.beaten ?? 0));
  if (!me || !s) return;
  add({ kind: 'burst', at, lane: me.lane, x: me.x, art: 'evolve', scale: 1.7 });
  add({ kind: 'text', at, lane: me.lane, x: me.x, text: ['', 'SILVER', 'GOLD', 'DIAMOND'][stageOf(s, me.beaten)], color: '#f0c763' });
  playSfx('upgrade_material');
}
/** A worn weapon goes off: the flash of a cannon, the sweep of a scythe. Thrown things are drawn by paint.ts. */
export function armFired(e: { gear: Gear; lane: number; x: number }, at: number, add: (f: Fx) => void, foe = false) {
  const kind = kindOf(e.gear), dir = foe ? -1 : 1;
  if (kind === 'cannon') add({ kind: 'burst', at, lane: e.lane, x: e.x + dir * 0.3, art: 'muzzle-thorn-cannon', scale: 0.55 + tierOf(e.gear) * 0.05, flip: foe, blast: true });
  if (kind === 'scythe') add({ kind: 'swing', at, lane: e.lane, x: e.x, gear: e.gear, flip: foe });
}
const SPLASH: Record<ArmKind, BurstId[]> = {
  cannon: ['explosion-small', 'explosion-small', 'explosion-small', 'impact-crystal-scorpion', 'impact-volt-dragonfly'],
  dagger: ['impact-slash', 'impact-slash', 'impact-slash', 'impact-slash', 'impact-slash'],
  lance: ['impact-stick-sniper', 'impact-stick-sniper', 'impact-stick-sniper', 'impact-crystal-scorpion', 'impact-crystal-scorpion'],
  scythe: ['impact-blade-mantis', 'impact-blade-mantis', 'impact-blade-mantis', 'impact-blade-mantis', 'impact-blade-mantis'],
};
const WIDE: Record<ArmKind, number> = { cannon: 1.15, dagger: 0.65, lance: 0.8, scythe: 0.95 };
export function armHit(e: { gear: Gear; lane: number; x: number; last: boolean; main: boolean }, me: Me, at: number, add: (f: Fx) => void, foe = false) {
  if (!foe && e.last) cheer(me?.gear, me, at, add);
  // A crowd of weapons shows a splash for only some of its hits.
  if (!e.main && ARM[kindOf(e.gear) as ArmKind].burst || (Math.abs(at - flashed) < 0.05 && !e.last)) return;
  flashed = at;
  const kind = kindOf(e.gear) as ArmKind, tier = tierOf(e.gear), id = foe ? undefined : getSave().dressed[kind], look = id && GEAR_SKINS[id];
  add({ kind: 'burst', at, lane: e.lane, x: e.x, art: (look?.burst as BurstId | undefined) ?? SPLASH[kind][tier - 1], scale: WIDE[kind] * (0.85 + tier * 0.07) });
  if (look?.sounds && Math.abs(at - heard) > 0.22) { heard = at; playSfx(look.sounds[Math.floor(Math.random() * look.sounds.length)]); }
  if (tier > 2) add({ kind: 'bits', at, lane: e.lane, x: e.x, seed: Math.floor(at * 977) % 9973, n: tier - 1, of: 'gold', power: 0.55 });
}

export function skinHit(e: { by: BugId; level: number; lane: number; x: number; main: boolean; gear?: Worn; last?: boolean }, me: { beaten?: number; lane: number; x: number } | undefined, at: number, add: (f: Fx) => void) {
  if (!e.main) return;
  const { wearing } = getSave(), worn = wornSkins(e.gear);
  const own = e.level === 1 ? wearing[e.by as UnitId] : undefined;
  const show = own && SKINS[own].burst ? SKINS[own] : worn.find((s) => s.burst);
  if (show?.burst) {
    add({ kind: 'burst', at: at + 0.04, lane: e.lane, x: e.x, art: show.burst as BurstId, scale: 1.25 });
    // A crowd of these would drown everything else.
    if (show.sounds && Math.abs(at - heard) > 0.22) { heard = at; playSfx(show.sounds[Math.floor(Math.random() * show.sounds.length)]); }
  }
  if (e.last) cheer(e.gear, me, at, add);
}
