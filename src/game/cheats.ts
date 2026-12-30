// What the test tools do to a battle. Nothing else may use these.
import { type BugId, BUGS, UNITS, type UnitId, type Build, type EnemyId, formOf, isBoss, isHybrid, NECTAR, type Power } from './data';
import type { Battle, GameEvent } from './engine';
import type { Weather } from './types';

type Inside = { spawn: (id: EnemyId, lane: number, build?: Build) => void; endWave: () => void; events: GameEvent[] };
const inside = (b: Battle) => b as unknown as Inside;
const clear = (b: Battle) => { b.enemies = []; b.spawns = []; b.graves = []; };

export const fillNectar = (b: Battle) => { b.nectar = NECTAR.max; };
export function jumpToWave(b: Battle, wave: number) { clear(b); b.phase = 'prep'; b.rest = null; b.wave = wave - 1; b.startWave(); }
export const beatWave = (b: Battle) => { b.spawns = []; b.graves = []; for (const e of b.enemies) e.hp = 0; };
export const winNow = (b: Battle) => { if (b.lastWave) b.wave = b.lastWave; b.phase = 'wave'; clear(b); if (b.lastWave) inside(b).endWave(); };
export const loseNow = (b: Battle) => { b.phase = 'lost'; };
/** A bug from the edge. Bosses keep to the middle lanes. */
export function sendEnemy(b: Battle, id: EnemyId, build?: Build) {
  if (b.phase === 'prep') { b.phase = 'wave'; b.rest = null; b.wave = Math.max(1, b.wave); }
  inside(b).spawn(id, isBoss(id) ? 1 + Math.floor(Math.random() * 3) : Math.floor(Math.random() * 5), build);
}
export function setWeather(b: Battle, weather: Weather) { b.weather = weather; inside(b).events.push({ type: 'weather', weather }); }
export function takePower(b: Battle, p: Power) {
  if (p.id === 'nuke') b.nuked = false;
  if (p.id === 'wizard') b.wizarded = false;
  if (b.hasRoomFor(p)) b.givePower(p); else b.powers[0] = { ...p };
}
export const hurtBugs = (b: Battle) => { for (const u of b.units) { u.hp = Math.max(1, u.hp - u.maxHp * 0.25); u.hitAt = b.time; } };
export const healBugs = (b: Battle) => { for (const u of b.units) u.hp = u.maxHp; };
export const evolveBugs = (b: Battle) => { for (const u of b.units) if (u.level < (isHybrid(u.id) ? 2 : 3)) { u.level += 1; u.hp = u.maxHp = formOf(u.id, u.level).hp; u.bornAt = b.time; } };
/** Puts any bug on the lawn, near the middle, without its price. */
export function tryBug(b: Battle, id: BugId) {
  const team = b.team, nectar = b.nectar;
  for (const lane of [2, 1, 3, 0, 4]) for (const col of BUGS[id].range > 3 || !BUGS[id].damage ? [1, 2, 0, 3] : [4, 3, 5]) {
    if (!b.isOpen(lane) || b.unitAt(lane, col)) continue;
    b.team = ['spitter']; b.nectar = NECTAR.max; b.readyAt.spitter = 0;
    b.place('spitter', lane, col);
    const u = b.unitAt(lane, col);
    b.team = team; b.nectar = nectar;
    if (u) { u.id = id; u.hp = u.maxHp = formOf(id, 1).hp; u.gear = undefined; u.spent = UNITS[id as UnitId]?.cost ?? 300; }
    return;
  }
}
export const setNight = (b: Battle, night: boolean | null) => { b.testNight = night; inside(b).events.push({ type: 'night', night: b.night }); };
export const newGuardians = (b: Battle) => { for (const g of b.guardians) { g.state = 'ready'; g.x = -0.65; } };
