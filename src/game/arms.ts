// Weapons fight by themselves, next to the bug's own attack. Used by battles and by Team deathmatch.
import { COLS, LEVEL_POWER } from './data';
import { ARMS, GEAR, type Gear, type GearKind, kindOf, shareIn, type Slot, tierOf, type Worn } from './gear';

export type ArmKind = Extract<GearKind, 'cannon' | 'dagger' | 'lance' | 'scythe'>;
export interface Arm { slot: Slot; gear: Gear; kind: ArmKind; damage: number; /** Seconds between attacks. */ every: number }
/** `reach` is in tiles. Lances go through several enemies; a cannonball bursts and a scythe sweeps, for `beside` of the damage to the others. */
export const ARM: Record<ArmKind, { reach: number; speed: number; through: number; burst: number; beside: number }> = {
  cannon: { reach: 20, speed: 6, through: 1, burst: 0.9, beside: 0.5 },
  dagger: { reach: 5, speed: 10, through: 1, burst: 0, beside: 0 },
  lance: { reach: 20, speed: 8.5, through: 3, burst: 0, beside: 0 },
  scythe: { reach: 1.7, speed: 0, through: 99, burst: 0, beside: 0.5 },
};
/** Something fired or thrown, on its way. */
export interface Bolt { key: number; gear: Gear; lane: number; x: number; /** Who fired it. */ by: number; power: number; left: number; hit: number[]; firedAt: number; dir: 1 | -1 }
export interface Foe { key: number; lane: number; x: number; hp: number }
/** Who carries weapons, and when each may strike again. */
export interface Armed { key: number; lane: number; x: number; level: number; gear?: Worn; armAt?: Partial<Record<Slot, number>> }

const made = new Map<string, Arm[]>();
export function armsOf(worn?: Worn): Arm[] {
  if (!worn) return [];
  const key = ARMS.map((s) => worn[s] ?? '').join();
  let out = made.get(key);
  if (!out) made.set(key, (out = ARMS.flatMap((slot) => { const gear = worn[slot]; if (!gear) return []; const kind = kindOf(gear) as ArmKind; return [{ slot, gear, kind, damage: GEAR[kind].by[tierOf(gear) - 1], every: GEAR[kind].every! / shareIn(worn, slot) }]; })));
  return out;
}

/** The weapons that go off now. `foes` are the ones it may hit; `ready` starts something flying, `cut` hits at once. */
export function fire(me: Armed, time: number, dir: 1 | -1, foes: Foe[], share: number, ready: (bolt: Omit<Bolt, 'key'>) => void, cut: (foe: Foe, amount: number, arm: Arm, main: boolean) => void, tell: (arm: Arm) => void) {
  const arms = armsOf(me.gear);
  arms.forEach((a, i) => {
    const next = (me.armAt ??= {})[a.slot] ??= time + 0.4 + i * 0.35;
    if (time < next) return;
    const { reach, through, beside } = ARM[a.kind], wide = a.kind === 'scythe';
    const near = foes.filter((f) => f.hp > 0 && f.x <= COLS + 0.1 && (f.x - me.x) * dir > -0.4 && (f.x - me.x) * dir <= reach && (f.lane === me.lane || (wide && Math.abs(f.lane - me.lane) === 1)));
    if (!near.length) return;
    me.armAt[a.slot] = time + a.every;
    const power = a.damage * LEVEL_POWER[me.level] * share;
    tell(a);
    if (wide) for (const f of near) cut(f, power * (f.lane === me.lane ? 1 : beside), a, f.lane === me.lane);
    else ready({ gear: a.gear, lane: me.lane, x: me.x + dir * 0.35, by: me.key, power, left: through, hit: [], firedAt: time, dir });
  });
}

/** Moves one along. False once it is spent or off the lawn. */
export function flyBolt(b: Bolt, dt: number, foes: Foe[], strike: (foe: Foe, amount: number, main: boolean) => void) {
  const arm = ARM[kindOf(b.gear) as ArmKind], from = b.x;
  b.x += arm.speed * dt * b.dir;
  const [lo, hi] = b.dir > 0 ? [from - 0.45, b.x + 0.2] : [b.x - 0.2, from + 0.45];
  const met = foes.filter((f) => f.lane === b.lane && f.hp > 0 && f.x >= lo && f.x <= hi && !b.hit.includes(f.key)).sort((p, q) => (p.x - q.x) * b.dir);
  for (const f of met) {
    b.hit.push(f.key);
    if (arm.burst) for (const o of foes) if (o !== f && o.lane === b.lane && o.hp > 0 && Math.abs(o.x - f.x) <= arm.burst) strike(o, b.power * arm.beside, false);
    strike(f, b.power, true);
    if (--b.left <= 0) return false;
  }
  return b.x > -0.6 && b.x < COLS + 0.6;
}
