// Team deathmatch: two teams send bugs at each other from both ends of the lawn. No React, no clock: call step(dt).
// The player's side is called blue here, as on the lawn, and is shown in green.
import { countBeaten, type Fame, together, warmUp } from './gearskins';
import { furor, isComing, running, type BugDef, type BugId, COLS, formOf, GUARDIAN_IDS, type GuardianId, isHybrid, LANES, maxStage, RECIPES, SHOT_SPEED, STARTER_GUARD, UNIT_ORDER, type UnitId, UNITS, windupOf, type Power, POWER_GIFTS, type PowerId } from './data';
import { type Armed, type Bolt, fire, flyBolt } from './arms';
import { better, type Gear, fit, fitted, type Outfit, type Worn } from './gear';
import type { GameEvent, Ground } from './engine';
import { matchup, type Weather } from './types';

export type Side = 'blue' | 'red';
export const SIDES: Side[] = ['blue', 'red'];
export const other = (s: Side): Side => (s === 'blue' ? 'red' : 'blue');
export const CLASH = { goal: 50, seconds: 240, doubleFor: 30, nectar: 200, perTick: 25, tickEvery: 2.2, max: 999, breach: 2, guardianCost: 350, guardianPoints: 5, /** Seconds between power-ups, and how long the choice stays open. */ giftEvery: 32, giftOpen: 9, slots: 3 };
export type Difficulty = 'easy' | 'normal' | 'hard';
/** How sharp the computer plays (0 to 1), how fast its Nectar comes, and the coins for beating it. */
export const DIFFICULTY: Record<Difficulty, { name: string; note: string; skill: number; income: number; coins: number }> = {
  easy: { name: 'Easy', note: 'Slow and careless', skill: 0.15, income: 0.72, coins: 60 },
  normal: { name: 'Normal', note: 'Merges and plans', skill: 0.6, income: 1, coins: 110 },
  hard: { name: 'Hard', note: 'Fast and ruthless', skill: 1, income: 1.12, coins: 180 },
};
export const DIFFICULTIES = Object.keys(DIFFICULTY) as Difficulty[];
/** What anyone gets for finishing a lost match. */
export const LOST_COINS = 25;
/** Bugs do more damage to each other than to the wild swarm, so fights stay quick. */
const FURY = 1.7;
const RANGE = 4.2;
const TOUCH = 0.6;

export interface Fighter extends Fame {
  key: number; side: Side; id: BugId | 'guardian'; guardian?: GuardianId; level: number; lane: number; x: number; hp: number; maxHp: number; cost: number;
  cooldown: number; bornAt: number; attackAt: number; hitAt: number; strikeAt: number | null; walking: boolean; armAt?: Armed['armAt'];
  slowUntil: number; slowFactor: number; poisonUntil: number; poisonRate: number;
  gear?: Worn; stunUntil?: number;
  /** Fighting for the other side until then. */ turnedUntil?: number;
}
export interface ClashShot { key: number; by?: number; side: Side; from: BugId; level: number; gear?: Worn; lane: number; x: number; firedAt: number; boost: number }
export type ClashEvent = GameEvent & { side?: Side } | { type: 'score'; side: Side; points: number; lane: number; x: number } | { type: 'offer'; side: Side } | { type: 'breach'; side: Side; lane: number } | { type: 'double' } | { type: 'match-point'; side: Side } | { type: 'clash-over'; winner: Side };

const BEAST: BugDef = { ...UNITS['rhino-beetle'], name: 'Apex Guardian', hp: 3600, damage: 130, every: 1.4, range: 0.9, shot: undefined, regen: undefined, types: [] };
export const defOf = (f: { id: Fighter['id']; level: number; gear?: Worn }): BugDef => (f.id === 'guardian' ? fit(BEAST, 'apex', f.gear) : fitted(f.id, f.level, f.gear));
/** What beating this bug is worth. */
export const worth = (f: { id: Fighter['id']; level: number }) => (f.id === 'guardian' ? CLASH.guardianPoints : isHybrid(f.id) ? 2 + f.level : f.level);
const paceOf = (def: BugDef) => Math.max(0.32, Math.min(0.75, 0.85 - def.hp / 2600));

export class Clash {
  time = 0;
  fighters: Fighter[] = [];
  shots: ClashShot[] = [];
  bolts: (Bolt & { side: Side })[] = [];
  score: Record<Side, number> = { blue: 0, red: 0 };
  nectar: Record<Side, number> = { blue: CLASH.nectar, red: CLASH.nectar };
  ready: Record<Side, Partial<Record<UnitId, number>>> = { blue: {}, red: {} };
  guardianUsed: Record<Side, boolean> = { blue: false, red: false };
  winner: Side | null = null;
  ground: Ground[] = Array.from({ length: LANES }, () => ({ front: COLS / 2, heat: 1, side: null }));
  kills: Record<Side, number> = { blue: 0, red: 0 };
  /** For the lawn, which is painted the same way as in the other modes. */
  weather: Weather = 'clear';
  readonly open = LANES;
  isOpen() { return true; }
  /** Power-ups in hand, the two to choose from, and those at work. */
  powers: Record<Side, (Power | null)[]> = { blue: Array(CLASH.slots).fill(null), red: Array(CLASH.slots).fill(null) };
  offer: Record<Side, { two: Power[]; until: number } | null> = { blue: null, red: null };
  active: Record<Side, Partial<Record<PowerId, { tier: 1 | 2 | 3; until: number }>>> = { blue: {}, red: {} };
  /** Test tools: green never runs out of Nectar or has to wait. */
  testRich = false;
  private giftAt = 14;
  private events: ClashEvent[] = [];
  private nextKey = 1;
  private tick = CLASH.tickEvery;
  private thinkAt: Record<Side, number> = { blue: 3, red: 3 };
  private seed: number;
  private pointCalled = false;

  constructor(readonly teams: Record<Side, UnitId[]>, seed = Date.now(), readonly difficulty: Difficulty = 'normal', private readonly bot: Partial<Record<Side, Difficulty>> = { red: difficulty }, private readonly outfits: Record<Side, Outfit> = { blue: {}, red: {} }, private readonly guards: Record<Side, GuardianId[]> = { blue: STARTER_GUARD, red: STARTER_GUARD }) { this.seed = seed >>> 0; }

  powerOn(side: Side, id: PowerId) { return this.active[side][id]?.tier ?? 0; }
  /** Bugs whose movement should be ready: both teams, what is out there, and what it could become. */
  forms() {
    const out = new Set(SIDES.flatMap((s) => this.teams[s].map((id) => `${id}:1`)));
    for (const a of this.fighters) if (a.id !== 'guardian') {
      out.add(`${a.id}:${a.level}`);
      for (const b of this.fighters) { const to = a === b ? null : this.union(a, b); if (to) out.add(`${to.id}:${to.level}`); }
    }
    return [...out].sort().join(',');
  }

  get left() { return Math.max(0, CLASH.seconds - this.time); }
  get double() { return this.left <= CLASH.doubleFor; }
  get over() { return this.winner !== null; }
  drainEvents() { const out = this.events; this.events = []; return out; }
  rechargeLeft(side: Side, id: UnitId) { return Math.max(0, Math.min(1, ((this.ready[side][id] ?? 0) - this.time) / (UNITS[id].recharge * 0.5))); }

  send(side: Side, id: UnitId | 'guardian', lane: number): 'ok' | 'poor' | 'recharging' | 'closed' {
    if (this.over || lane < 0 || lane >= LANES) return 'closed';
    const beast = id === 'guardian';
    if (beast ? this.guardianUsed[side] : !this.teams[side].includes(id)) return 'closed';
    const cost = beast ? CLASH.guardianCost : UNITS[id].cost;
    if (this.nectar[side] < cost) return 'poor';
    if (!beast && this.time < (this.ready[side][id] ?? 0)) return 'recharging';
    this.nectar[side] -= cost;
    if (beast) this.guardianUsed[side] = true; else this.ready[side][id] = this.time + UNITS[id].recharge * 0.5;
    const x = side === 'blue' ? 0.35 : COLS - 0.35;
    const who = beast ? this.guards[side][lane] : id, gear = this.outfits[side][who], hp = defOf({ id, level: 1, gear }).hp;
    this.fighters.push({ key: this.nextKey++, side, id, guardian: beast ? who as GuardianId : undefined, level: 1, gear, lane, x, hp, maxHp: hp, cost, cooldown: 0.5, bornAt: this.time, attackAt: -9, hitAt: -9, strikeAt: null, walking: true, slowUntil: 0, slowFactor: 1, poisonUntil: 0, poisonRate: 0 });
    this.events.push(beast ? { type: 'guardian', lane, side, id: who as GuardianId } : { type: 'place', unit: id, lane, x, side });
    return 'ok';
  }

  step(dt: number) {
    if (this.over) return;
    const wasDouble = this.double;
    this.time += dt;
    if (!wasDouble && this.double) this.events.push({ type: 'double' });
    if (this.testRich) { this.nectar.blue = CLASH.max; this.ready.blue = {}; }
    this.tick -= dt;
    if (this.tick <= 0) { this.tick += CLASH.tickEvery; for (const s of SIDES) this.pay(s, CLASH.perTick * (this.bot[s] ? DIFFICULTY[this.bot[s]].income : 1) * (1 + this.powerOn(s, 'nectar-rush'))); }
    for (const s of SIDES) {
      if (this.time >= this.thinkAt[s] && this.bot[s]) { const { skill } = DIFFICULTY[this.bot[s]]; this.thinkAt[s] = this.time + 0.9 + (1 - skill) * 2 + this.random() * 0.8; this.think(s, skill); }
      for (const id of Object.keys(this.active[s]) as PowerId[]) if (this.time >= this.active[s][id]!.until) { delete this.active[s][id]; if (!this.bot[s]) this.events.push({ type: 'power-over', power: id, side: s }); }
      // Nobody chose: the first one it is.
      if (this.offer[s] && this.time >= this.offer[s]!.until) this.pick(s, 0);
    }
    if (this.time >= this.giftAt) { this.giftAt += CLASH.giftEvery; this.gift(); }
    for (const f of this.fighters) if (f.turnedUntil !== undefined && this.time >= f.turnedUntil) { f.turnedUntil = undefined; f.side = other(f.side); f.strikeAt = null; }
    for (const f of this.fighters) this.act(f, dt);
    this.stepArms(dt);
    this.fly(dt);
    this.join();
    this.bury();
    this.breach();
    this.colorGround(dt);
    // Level at the bell: the next point decides.
    if (!this.over && this.time >= CLASH.seconds && this.score.blue !== this.score.red) this.finish(this.score.blue > this.score.red ? 'blue' : 'red');
  }

  private pay(side: Side, n: number) { this.nectar[side] = Math.min(CLASH.max, this.nectar[side] + n); }
  private finish(winner: Side) { this.winner = winner; this.events.push({ type: 'clash-over', winner }); }
  private give(side: Side, points: number, lane: number, x: number) {
    if (this.over) return;
    const n = points * (this.double ? 2 : 1);
    this.score[side] = Math.min(CLASH.goal, this.score[side] + n);
    this.events.push({ type: 'score', side, points: n, lane, x });
    if (this.score[side] >= CLASH.goal) this.finish(side);
    else if (!this.pointCalled && this.score[side] >= CLASH.goal - 5) { this.pointCalled = true; this.events.push({ type: 'match-point', side }); }
  }
  /** Both sides get to choose one of the same two. The later it is, the stronger; whoever is far behind gets one tier more. */
  private gift() {
    const first = Math.floor(this.random() * POWER_GIFTS.length), second = (first + 1 + Math.floor(this.random() * (POWER_GIFTS.length - 1))) % POWER_GIFTS.length;
    const pool = [POWER_GIFTS[first], POWER_GIFTS[second]], tier = this.time < 85 ? 1 : this.time < 175 ? 2 : 3;
    for (const s of SIDES) {
      const behind = this.score[other(s)] - this.score[s] >= 12 ? 1 : 0;
      this.offer[s] = { two: pool.map((id) => ({ id, tier: Math.min(3, tier + behind) as 1 | 2 | 3 })), until: this.time + CLASH.giftOpen };
      this.events.push({ type: 'offer', side: s });
    }
  }
  /** Takes one of the two. It merges with a twin in hand; with full hands it takes the place of the oldest. */
  pick(side: Side, i: number) {
    const p = this.offer[side]?.two[i], hand = this.powers[side];
    if (!p) return false;
    this.offer[side] = null;
    const twin = hand.findIndex((h) => h && h.id === p.id && h.tier === p.tier && h.tier < 3), free = hand.indexOf(null);
    if (twin >= 0) { hand[twin] = { id: p.id, tier: (p.tier + 1) as 2 | 3 }; this.events.push({ type: 'power-merged', power: p.id, tier: p.tier + 1, slot: twin, side }); return true; }
    if (free >= 0) hand[free] = p; else { hand.shift(); hand.push(p); }
    this.events.push({ type: 'power-earned', power: p.id, tier: p.tier, slot: free >= 0 ? free : CLASH.slots - 1, side });
    return true;
  }
  /** Seconds a power-up lasts here: matches are short. */
  static seconds(p: Power) { return { 'auto-merge': [8, 11, 14], 'all-directions': [8, 11, 14], 'nectar-rush': [9, 12, 15], mutiny: [6, 8, 10], earthquake: [0, 0, 0], shockwave: [0, 0, 0], nuke: [0, 0, 0], wizard: [0, 0, 0] }[p.id][p.tier - 1]; }
  use(side: Side, slot: number) {
    const p = this.powers[side][slot];
    if (!p || this.over) return false;
    const foes = this.fighters.filter((f) => f.side !== side && f.hp > 0), home = side === 'blue' ? 0 : COLS;
    if (!foes.length && ['earthquake', 'shockwave', 'mutiny'].includes(p.id)) return false;
    this.powers[side][slot] = null;
    foes.sort((a, b) => Math.abs(a.x - home) - Math.abs(b.x - home));
    this.events.push({ type: 'power', power: p.id, tier: p.tier, side });
    const seconds = Clash.seconds(p);
    if (p.id === 'earthquake') for (const f of foes) { f.hp -= [150, 340, 700][p.tier - 1] * (f.id === 'guardian' ? 0.6 : 1); f.hitAt = this.time; f.stunUntil = Math.max(f.stunUntil ?? 0, this.time + 1 + p.tier * 0.5); f.strikeAt = null; }
    else if (p.id === 'shockwave') for (const f of foes) { if (p.tier === 1 && f.lane !== foes[0].lane) continue; f.x = side === 'blue' ? Math.min(COLS - 0.2, f.x + (p.tier === 3 ? 4 : 2.5)) : Math.max(0.2, f.x - (p.tier === 3 ? 4 : 2.5)); f.strikeAt = null; if (p.tier === 3) { f.slowUntil = this.time + 5; f.slowFactor = 0.5; } }
    else if (p.id === 'mutiny') for (const f of foes.filter((x) => x.id !== 'guardian' && x.turnedUntil === undefined).slice(0, [3, Math.max(3, Math.ceil(foes.length / 2)), 99][p.tier - 1])) { f.side = side; f.turnedUntil = this.time + seconds; f.strikeAt = null; }
    else this.active[side][p.id] = running(this.active[side][p.id], p, this.time, seconds);
    return true;
  }

  /** Distance from f to o along the way f is facing. */
  private ahead(f: Fighter, x: number) { return f.side === 'blue' ? x - f.x : f.x - x; }

  private act(f: Fighter, dt: number) {
    if (f.hp <= 0) return;
    const def = defOf(f);
    if (f.poisonUntil > this.time) f.hp -= f.poisonRate * dt;
    if (def.regen) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * def.regen * dt);
    if ((f.stunUntil ?? 0) > this.time) { f.walking = false; return; }
    const pace = f.slowUntil > this.time ? f.slowFactor : 1;
    f.cooldown -= dt * pace;
    f.walking = false;
    if (def.makes) {
      // Nectar makers stay at home and work.
      if (f.strikeAt !== null && this.time >= f.strikeAt) { f.strikeAt = null; this.pay(f.side, def.makes); if (f.id !== 'guardian') this.events.push({ type: 'nectar-made', unit: f.id, level: f.level, lane: f.lane, x: f.x, amount: def.makes, side: f.side }); }
      else if (f.strikeAt === null && f.cooldown <= 0) { f.cooldown = def.every; f.attackAt = this.time; f.strikeAt = this.time + windupOf(def); }
      return;
    }
    if (def.mends) for (const v of this.fighters) if (v !== f && v.side === f.side && Math.abs(v.lane - f.lane) <= 1 && Math.abs(v.x - f.x) <= 1.5) v.hp = Math.min(v.maxHp, v.hp + v.maxHp * def.mends * dt);
    const reach = def.shot ? RANGE : Math.max(TOUCH, Math.min(def.range, 1.4));
    let foe: Fighter | undefined, blocked = false;
    for (const o of this.fighters) {
      if (o === f || o.lane !== f.lane || o.hp <= 0) continue;
      const d = this.ahead(f, o.x);
      if (o.side === f.side) {
        // Friends keep a little apart, unless they are about to become one.
        if (d > 0 && d < 0.55 && !defOf(o).makes && !this.union(f, o)) blocked = true;
      } else if (d > -0.5 && d <= reach && (!foe || d < this.ahead(f, foe.x))) foe = o;
    }
    if (f.strikeAt !== null) {
      if (this.time < f.strikeAt) return;
      f.strikeAt = null;
      if (f.id !== 'guardian') this.events.push({ type: 'strike', unit: f.id, level: f.level, lane: f.lane, x: f.x, side: f.side });
      const wide = this.powerOn(f.side, 'all-directions');
      if (def.shot && f.id !== 'guardian') for (const lane of wide ? [f.lane, f.lane - 1, f.lane + 1] : [f.lane]) {
        if (lane >= 0 && lane < LANES) this.shots.push({ key: this.nextKey++, side: f.side, from: f.id, level: f.level, gear: f.gear, by: f.key, lane, x: f.x + (f.side === 'blue' ? 0.35 : -0.35), firedAt: this.time, boost: 1 + Math.max(0, wide - 1) * 0.5 });
      }
      else if (foe) for (const o of this.fighters) if (o === foe || (o.side !== f.side && o.lane === f.lane && o.hp > 0 && (def.splash || def.range > 1.4 || f.id === 'guardian') && Math.abs(o.x - foe.x) < (def.splash ?? 1))) this.hurt(o, f, def, o === foe);
      return;
    }
    if (foe) {
      if (def.damage && f.cooldown <= 0) { f.cooldown = def.every / (1 + furor(def, f)); f.attackAt = this.time; f.strikeAt = this.time + windupOf(def); if (f.id !== 'guardian') this.events.push({ type: 'attack', unit: f.id }); }
      // A shooter holds its distance; a fighter with no attack of its own waits behind the others.
      return;
    }
    if (blocked) return;
    f.walking = true;
    f.x += (f.side === 'blue' ? 1 : -1) * paceOf(def) * pace * dt;
  }

  private hurt(o: Fighter, by: { id: Fighter['id']; level: number; side: Side; key?: number; gear?: Worn }, def: BugDef, main: boolean, boost = 1) {
    const m = matchup(def.types, defOf(o).types);
    const alive = o.hp > 0;
    o.hp -= def.damage * FURY * m * boost * (1 - (defOf(o).guard ?? 0));
    o.hitAt = this.time;
    if (def.push && o.id !== 'guardian') o.x = Math.max(0, Math.min(COLS, o.x + def.push * (by.side === 'blue' ? 1 : -1)));
    if (def.slow) { o.slowUntil = this.time + def.slow.seconds; o.slowFactor = def.slow.factor; }
    if (def.poison) { o.poisonUntil = this.time + def.poison.seconds; o.poisonRate = def.poison.perSecond * FURY * m; }
    const last = alive && o.hp <= 0, me = by.gear && this.fighters.find((f) => f.key === by.key);
    if (me) { if (last) countBeaten(me, this.time); else if (main) warmUp(me, this.time, 0.03); }
    this.events.push({ type: 'hit', by: by.id === 'guardian' ? 'rhino-beetle' : by.id, level: by.level, key: by.key, gear: by.gear, last, main, lane: o.lane, x: o.x, metal: defOf(o).types.includes('metal'), matchup: m, shot: def.shot, side: by.side });
  }

  /** Weapons strike on their own, on both sides. */
  private stepArms(dt: number) {
    const sides = { blue: this.fighters.filter((f) => f.side === 'blue'), red: this.fighters.filter((f) => f.side === 'red') };
    for (const f of this.fighters) {
      if (!f.gear || f.hp <= 0 || (f.stunUntil ?? 0) > this.time) continue;
      fire(f, this.time, f.side === 'blue' ? 1 : -1, sides[other(f.side)], FURY, (b) => this.bolts.push({ ...b, key: this.nextKey++, side: f.side }),
        (o, n, arm, main) => this.wound(o as Fighter, n, arm.gear, f.key, main, f.side), (a) => this.events.push({ type: 'arm', gear: a.gear, lane: f.lane, x: f.x, key: f.key, side: f.side }));
    }
    this.bolts = this.bolts.filter((b) => flyBolt(b, dt, sides[other(b.side)], (o, n, main) => this.wound(o as Fighter, n, b.gear, b.by, main, b.side)));
  }
  private wound(o: Fighter, n: number, gear: Gear, by: number, main: boolean, side: Side) {
    const alive = o.hp > 0, me = this.fighters.find((f) => f.key === by);
    o.hp -= n * (1 - (defOf(o).guard ?? 0));
    o.hitAt = this.time;
    const last = alive && o.hp <= 0;
    if (me) { if (last) countBeaten(me, this.time); else if (main) warmUp(me, this.time, 0.02); }
    this.events.push({ type: 'arm-hit', gear, lane: o.lane, x: o.x, key: by, last, main, side });
  }

  private fly(dt: number) {
    this.shots = this.shots.filter((s) => {
      s.x += SHOT_SPEED * dt * (s.side === 'blue' ? 1 : -1);
      const hit = this.fighters.find((o) => o.side !== s.side && o.lane === s.lane && o.hp > 0 && Math.abs(o.x - s.x) < 0.3);
      if (hit) {
        const def = defOf({ id: s.from, level: s.level, gear: s.gear }), wide = def.splash ?? (def.rolls ? 0.8 : 0);
        for (const o of this.fighters) if (o === hit || (wide && o.side !== s.side && o.lane === s.lane && o.hp > 0 && Math.abs(o.x - hit.x) <= wide)) this.hurt(o, { id: s.from, level: s.level, side: s.side, key: s.by, gear: s.gear }, def, o === hit, s.boost);
      }
      return !hit && s.x > -0.5 && s.x < COLS + 0.5;
    });
  }

  private union(a: Fighter, b: Fighter): { id: BugId; level: number } | null {
    if (a.id === 'guardian' || b.id === 'guardian' || a.side !== b.side || a.turnedUntil !== undefined || b.turnedUntil !== undefined) return null;
    if (a.id === b.id) return a.level === b.level && a.level < maxStage(a.id) ? { id: a.id, level: a.level + 1 } : null;
    if (isHybrid(a.id) || isHybrid(b.id)) return null;
    const r = RECIPES.find(([p, q]) => (p === a.id && q === b.id) || (p === b.id && q === a.id));
    if (r && isComing(r[2])) return null;
    return r ? { id: r[2], level: Math.min(a.level, b.level, maxStage(r[2])) } : null;
  }

  /** Two that match and meet in a lane become one. */
  private join() {
    for (const a of this.fighters) for (const b of this.fighters) {
      // Auto-Merge calls them together from anywhere in the lane, or from any lane.
      const call = this.powerOn(a.side, 'auto-merge');
      if (a === b || a.side !== b.side || a.hp <= 0 || b.hp <= 0 || (a.lane !== b.lane && call < 2) || (!call && Math.abs(a.x - b.x) > 0.5) || this.ahead(a, b.x) < 0) continue;
      const to = this.union(a, b);
      if (!to || a.id === 'guardian') continue;
      const gear = better(a.gear, b.gear), maxHp = defOf({ ...to, gear }).hp, health = Math.max(a.hp / a.maxHp, b.hp / b.maxHp);
      this.events.push({ type: 'merge', result: to.id, level: to.level, lane: b.lane, x: b.x, isNew: false, from: { id: a.id, level: a.level, lane: a.lane, x: a.x }, side: a.side });
      Object.assign(b, { ...to, ...together(a, b, this.time), gear, key: this.nextKey++, cost: a.cost + b.cost, maxHp, hp: maxHp * health, cooldown: 0.3, bornAt: this.time, attackAt: -9, hitAt: -9, strikeAt: null, armAt: undefined });
      a.hp = 0; a.maxHp = 0; // gone into the other, not beaten
      this.fighters = this.fighters.filter((f) => f !== a);
      return;
    }
  }

  private bury() {
    for (const f of this.fighters) {
      if (f.hp > 0) continue;
      if (f.turnedUntil !== undefined) { // A traitor is nobody's prize.
        this.events.push({ type: 'unit-death', unit: f.id as BugId, level: f.level, lane: f.lane, x: f.x, side: other(f.side) });
        continue;
      }
      const foe = other(f.side);
      this.kills[foe] += 1;
      this.pay(foe, 10 * worth(f));
      if (f.id !== 'guardian') this.events.push({ type: 'unit-death', unit: f.id, level: f.level, lane: f.lane, x: f.x, side: f.side, gear: f.gear, beaten: f.beaten });
      this.give(foe, worth(f), f.lane, f.x);
    }
    this.fighters = this.fighters.filter((f) => f.hp > 0);
  }

  private breach() {
    for (const f of this.fighters) {
      if (f.side === 'blue' ? f.x < COLS + 0.2 : f.x > -0.2) continue;
      f.hp = 0;
      this.events.push({ type: 'breach', side: f.side, lane: f.lane });
      this.give(f.side, CLASH.breach, f.lane, f.side === 'blue' ? COLS - 0.6 : 0.6);
    }
    this.fighters = this.fighters.filter((f) => f.hp > 0);
  }

  /** The grass follows the front line of each lane. */
  private colorGround(dt: number) {
    this.ground.forEach((g, lane) => {
      let blue = -1, red = COLS + 1;
      for (const f of this.fighters) if (f.lane === lane && !defOf(f).makes) { if (f.side === 'blue') blue = Math.max(blue, f.x); else red = Math.min(red, f.x); }
      const goal = blue < 0 && red > COLS ? g.front : blue < 0 ? Math.min(g.front, red - 0.3) : red > COLS ? Math.max(g.front, blue + 0.3) : (blue + red) / 2;
      g.front += Math.max(-dt * 2, Math.min(dt * 2, goal - g.front));
      const side = g.front > COLS * 0.7 ? 'blue' : g.front < COLS * 0.3 ? 'red' : g.side;
      if (side && side !== g.side) { g.side = side; this.events.push({ type: 'ground', lane, side }); }
    });
  }

  /** Which power-up it takes, and when it uses the ones it has. */
  private plan(side: Side, skill: number) {
    const foes = this.fighters.filter((f) => f.side !== side), mine = this.fighters.filter((f) => f.side === side), home = side === 'blue' ? 0 : COLS;
    const near = foes.filter((f) => Math.abs(f.x - home) < 2.6), pairs = mine.filter((a, i) => mine.slice(i + 1).some((b) => this.union(a, b))).length, guns = mine.filter((f) => defOf(f).shot).length;
    /** How much good it would do right now. 1 is worth it. */
    const good: Partial<Record<PowerId, number>> = {
      earthquake: foes.length / 4, shockwave: near.length / 1.5, mutiny: foes.length / 3.5, 'all-directions': (guns && foes.length) ? guns / 2.5 : 0, 'auto-merge': pairs / 1.6, 'nectar-rush': 1,
    };
    const offer = this.offer[side];
    if (offer) { this.pick(side, this.random() < skill && (good[offer.two[1].id] ?? 0) > (good[offer.two[0].id] ?? 0) ? 1 : 0); return true; }
    if (this.random() > 0.2 + skill * 0.6) return false;
    // A careless one just presses the button.
    const at = this.powers[side].findIndex((p) => p && ((good[p.id] ?? 0) >= 1 || this.random() > 0.75 + skill * 0.25));
    return at >= 0 && this.use(side, at);
  }

  /** The computer: answers the lane in most danger, evolves when it can, and pushes where it is ahead. */
  private think(side: Side, skill: number) {
    if (this.plan(side, skill)) return;
    const team = this.teams[side], bank = this.nectar[side], foe = other(side);
    const makers = this.fighters.filter((f) => f.side === side && defOf(f).makes).length;
    const can = team.filter((id) => UNITS[id].cost <= bank && this.time >= (this.ready[side][id] ?? 0));
    const lanes = Array.from({ length: LANES }, (_, lane) => {
      let mine = 0, theirs = 0, near = COLS;
      for (const f of this.fighters) if (f.lane === lane && !defOf(f).makes) {
        const v = f.cost * (0.3 + 0.7 * f.hp / f.maxHp);
        if (f.side === side) mine += v; else { theirs += v; near = Math.min(near, side === 'red' ? COLS - f.x : f.x); }
      }
      return { lane, mine, theirs, danger: theirs ? (theirs - mine) * (1.5 - near / COLS) : -mine * 0.2 };
    });
    const worst = lanes.reduce((a, b) => (b.danger + this.random() * 40 > a.danger ? b : a));
    if (!this.guardianUsed[side] && bank >= CLASH.guardianCost && (worst.danger > 180 || this.left < 70)) { this.send(side, 'guardian', worst.lane); return; }
    if (this.random() > 0.35 + skill * 0.65) return; // hesitates now and then
    const maker = can.find((id) => UNITS[id].makes);
    if (maker && makers < 2 && this.time < 120 && worst.danger < 80) { this.send(side, maker, Math.floor(this.random() * LANES)); return; }
    const fighters = can.filter((id) => !UNITS[id].makes);
    if (!fighters.length || (worst.danger < 60 && bank < 130)) return;
    let best: { id: UnitId; lane: number; v: number } | null = null;
    for (const id of fighters) for (const l of worst.danger > 60 ? [worst] : lanes) {
      const foes = this.fighters.filter((f) => f.lane === l.lane && f.side === foe);
      let v = UNITS[id].cost * 0.4 + this.random() * 60;
      for (const f of foes) v += (matchup(UNITS[id].types, defOf(f).types) - 1) * 80;
      // A shooter wants someone in front of it; a pair wants to meet.
      const friends = this.fighters.filter((f) => f.lane === l.lane && f.side === side && !defOf(f).makes);
      if (UNITS[id].shot && !friends.length) v -= 25;
      if (friends.some((f) => f.id === id && f.level === 1) || friends.some((f) => RECIPES.some(([p, q]) => (p === f.id && q === id) || (q === f.id && p === id)))) v += 90 * skill;
      if (!best || v > best.v) best = { id, lane: l.lane, v };
    }
    if (best) this.send(side, best.id, best.lane);
  }

  private random() {
    this.seed = (this.seed + 0x6d2b79f5) >>> 0;
    let t = this.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

/** A computer team with a bit of everything: two that take hits, three shooters, and sometimes a Nectar maker. */
export function rivalTeam(random = Math.random): UnitId[] {
  const pool = UNIT_ORDER.filter((id) => !isComing(id)).sort(() => random() - 0.5);
  const tough = pool.filter((id) => !UNITS[id].shot && !UNITS[id].makes && UNITS[id].damage), far = pool.filter((id) => UNITS[id].shot);
  const team = [...tough.slice(0, 2), ...far.slice(0, 3)];
  if (![...team].some((id) => UNITS[id].cost <= 75)) team[1] = 'ant-swarm';
  const last = random() < 0.6 ? 'nectar-firefly' : tough[2];
  return [...new Set([...team, last])];
}
/** Five Guardians for the other team. */
export function rivalGuard(random = Math.random): GuardianId[] {
  const pool = [...GUARDIAN_IDS];
  return STARTER_GUARD.map(() => pool.splice(Math.floor(random() * pool.length), 1)[0]);
}
/** The other team wears gear as good as the player's, on bugs of its own choosing. */
export function rivalOutfit(team: UnitId[], player: UnitId[], outfit: Outfit, guard: GuardianId[] = [], ours: GuardianId[] = []): Outfit {
  const worn = player.map((id) => outfit[id]).filter((w): w is Worn => !!w);
  return { ...Object.fromEntries(worn.slice(0, team.length).map((w, i) => [team[i], w])), ...Object.fromEntries(guard.flatMap((id, i) => (outfit[ours[i]] ? [[id, outfit[ours[i]]]] : []))) };
}
