// What a worn skin adds to a hit: its own flash and sound, and a cheer when an evolving one grows.
import type { BurstId } from '../art';
import { playSfx } from '../audio/sfx';
import type { BugId, UnitId } from '../game/data';
import { kindOf, SLOTS, type Worn } from '../game/gear';
import { GEAR_SKINS, stageOf } from '../game/gearskins';
import { SKINS } from '../game/shop';
import { getSave } from '../save';
import type { Fx } from './fx';

let heard = 0;
export function skinHit(e: { by: BugId; level: number; lane: number; x: number; main: boolean; gear?: Worn; last?: boolean }, me: { beaten?: number; lane: number; x: number } | undefined, at: number, add: (f: Fx) => void) {
  if (!e.main) return;
  const { dressed, wearing } = getSave();
  const worn = [...new Set(SLOTS.flatMap((s) => (e.gear?.[s] ? dressed[kindOf(e.gear[s]!)] ?? [] : [])))].map((id) => GEAR_SKINS[id]);
  const own = e.level === 1 ? wearing[e.by as UnitId] : undefined;
  const show = own && SKINS[own].burst ? SKINS[own] : worn.find((s) => s.burst);
  if (show?.burst) {
    add({ kind: 'burst', at: at + 0.04, lane: e.lane, x: e.x, art: show.burst as BurstId, scale: 1.25 });
    // A crowd of these would drown everything else.
    if (show.sounds && Math.abs(at - heard) > 0.22) { heard = at; playSfx(show.sounds[Math.floor(Math.random() * show.sounds.length)]); }
  }
  if (e.last && me) for (const s of worn) if (s.at?.includes(me.beaten ?? 0)) {
    add({ kind: 'burst', at, lane: me.lane, x: me.x, art: 'evolve', scale: 1.7 });
    add({ kind: 'text', at, lane: me.lane, x: me.x, text: ['', 'SILVER', 'GOLD', 'DIAMOND'][stageOf(s, me.beaten)], color: '#f0c763' });
    playSfx('upgrade_material');
    break;
  }
}
