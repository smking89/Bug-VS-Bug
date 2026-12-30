// Red vs Blue: two teams send bugs at each other from both ends of the lawn. No React, no clock: call step(dt).
import { isComing, type BugDef, type BugId, COLS, formOf, type GuardianId, isHybrid, LANES, maxStage, RECIPES, SHOT_SPEED, STARTER_GUARD, UNIT_ORDER, type UnitId, UNITS, windupOf } from './data';
import type { GameEvent, Ground } from './engine';
import { matchup } from './types';

export type Side = 'blue' | 'red';
export const SIDES: Side[] = ['blue', 'red'];
export const other = (s: Side): Side => (s === 'blue' ? 'red' : 'blue');
export const CLASH = { goal: 50, seconds: 240, doubleFor: 30, nectar: 200, perTick: 25, tickEvery: 2.2, max: 999, breach: 2, guardianCost: 350, guardianPoints: 5 };
/** Bugs do more damage to each other than to the wild swarm, so fights stay quick. */
const FURY = 1.7;
const RANGE = 4.2;
const TOUCH = 0.6;

export interface Fighter {
  key: number; side: Side; id: BugId | 'guardian'; guardian?: GuardianId; level: number; lane: number; x: number; hp: number; maxHp: number; cost: number;
  cooldown: number; bornAt: number; attackAt: number; hitAt: number; strikeAt: number | null; walking: boolean;
  slowUntil: number; slowFactor: number; poisonUntil: number; poisonRate: number;
}
export interface ClashShot { key: number; side: Side; from: BugId; level: number; lane: number; x: number; firedAt: number }
export type ClashEvent = GameEvent & { side?: Side } | { type: 'score'; side: Side; points: number; lane: number; x: number } | { type: 'breach'; side: Side; lane: number } | { type: 'double' } | { type: 'match-point'; side: Side } | { type: 'clash-over'; winner: Side };

const BEAST: BugDef = { ...UNITS['rhino-beetle'], name: 'Apex Guardian', hp: 3600, damage: 130, every: 1.4, range: 0.9, shot: undefined, regen: undefined, types: [] };
export const defOf = (f: { id: Fighter['id']; level: number }): BugDef => (f.id === 'guardian' ? BEAST : formOf(f.id, f.level));
/** What beating this bug is worth. */
export const worth = (f: { id: Fighter['id']; level: number }) => (f.id === 'guardian' ? CLASH.guardianPoints : isHybrid(f.id) ? 2 + f.level : f.level);
const paceOf = (def: BugDef) => Math.max(0.32, Math.min(0.75, 0.85 - def.hp / 2600));

export class Clash {
  time = 0;
  fighters: Fighter[] = [];
  shots: ClashShot[] = [];
  score: Record<Side, number> = { blue: 0, red: 0 };
  nectar: Record<Side, number> = { blue: CLASH.nectar, red: CLASH.nectar };
  ready: Record<Side, Partial<Record<UnitId, number>>> = { blue: {}, red: {} };
  guardianUsed: Record<Side, boolean> = { blue: false, red: false };
  winner: Side | null = null;
  ground: Ground[] = Array.from({ length: LANES }, () => ({ front: COLS / 2, heat: 1, side: null }));
  kills: Record<Side, number> = { blue: 0, red: 0 };
  private events: ClashEvent[] = [];
  private nextKey = 1;
  private tick = CLASH.tickEvery;
  private thinkAt = 3;
  private seed: number;
  private pointCalled = false;

  constructor(readonly teams: Record<Side, UnitId[]>, seed = Date.now(), /** How sharp the computer plays, 0 to 1. */ private readonly skill = 0.6, private readonly bot: Side[] = ['red']) { this.seed = seed >>> 0; }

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
    const hp = defOf({ id, level: 1 }).hp;
    this.fighters.push({ key: this.nextKey++, side, id, guardian: beast ? STARTER_GUARD[lane] : undefined, level: 1, lane, x, hp, maxHp: hp, cost, cooldown: 0.5, bornAt: this.time, attackAt: -9, hitAt: -9, strikeAt: null, walking: true, slowUntil: 0, slowFactor: 1, poisonUntil: 0, poisonRate: 0 });
    this.events.push(beast ? { type: 'guardian', lane, side, id: STARTER_GUARD[lane] } : { type: 'place', unit: id, lane, x, side });
    return 'ok';
  }

  step(dt: number) {
    if (this.over) return;
    const wasDouble = this.double;
    this.time += dt;
    if (!wasDouble && this.double) this.events.push({ type: 'double' });
    this.tick -= dt;
    if (this.tick <= 0) { this.tick += CLASH.tickEvery; for (const s of SIDES) this.pay(s, CLASH.perTick); }
    if (this.time >= this.thinkAt) { this.thinkAt = this.time + 0.9 + (1 - this.skill) * 1.6 + this.random() * 0.8; for (const s of this.bot) this.think(s); }
    for (const f of this.fighters) this.act(f, dt);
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
  /** Distance from f to o along the way f is facing. */
  private ahead(f: Fighter, x: number) { return f.side === 'blue' ? x - f.x : f.x - x; }

  private act(f: Fighter, dt: number) {
    if (f.hp <= 0) return;
    const def = defOf(f);
    if (f.poisonUntil > this.time) f.hp -= f.poisonRate * dt;
    if (def.regen) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * def.regen * dt);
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
      if (def.shot && f.id !== 'guardian') this.shots.push({ key: this.nextKey++, side: f.side, from: f.id, level: f.level, lane: f.lane, x: f.x + (f.side === 'blue' ? 0.35 : -0.35), firedAt: this.time });
      else if (foe) for (const o of this.fighters) if (o === foe || (o.side !== f.side && o.lane === f.lane && o.hp > 0 && (def.splash || f.id === 'guardian') && Math.abs(o.x - foe.x) < (def.splash ?? 1))) this.hurt(o, f, def, o === foe);
      return;
    }
    if (foe) {
      if (def.damage && f.cooldown <= 0) { f.cooldown = def.every; f.attackAt = this.time; f.strikeAt = this.time + windupOf(def); if (f.id !== 'guardian') this.events.push({ type: 'attack', unit: f.id }); }
      // A shooter holds its distance; a fighter with no attack of its own waits behind the others.
      return;
    }
    if (blocked) return;
    f.walking = true;
    f.x += (f.side === 'blue' ? 1 : -1) * paceOf(def) * pace * dt;
  }

  private hurt(o: Fighter, by: { id: Fighter['id']; level: number; side: Side }, def: BugDef, main: boolean) {
    const m = matchup(def.types, defOf(o).types);
    o.hp -= def.damage * FURY * m;
    o.hitAt = this.time;
    if (def.push && o.id !== 'guardian') o.x = Math.max(0, Math.min(COLS, o.x + def.push * (by.side === 'blue' ? 1 : -1)));
    if (def.slow) { o.slowUntil = this.time + def.slow.seconds; o.slowFactor = def.slow.factor; }
    if (def.poison) { o.poisonUntil = this.time + def.poison.seconds; o.poisonRate = def.poison.perSecond * FURY * m; }
    this.events.push({ type: 'hit', by: by.id === 'guardian' ? 'rhino-beetle' : by.id, level: by.level, main, lane: o.lane, x: o.x, metal: defOf(o).types.includes('metal'), matchup: m, shot: def.shot, side: by.side });
  }

  private fly(dt: number) {
    this.shots = this.shots.filter((s) => {
      s.x += SHOT_SPEED * dt * (s.side === 'blue' ? 1 : -1);
      const hit = this.fighters.find((o) => o.side !== s.side && o.lane === s.lane && o.hp > 0 && Math.abs(o.x - s.x) < 0.3);
      if (hit) {
        const def = formOf(s.from, s.level), wide = def.splash ?? (def.rolls ? 0.8 : 0);
        for (const o of this.fighters) if (o === hit || (wide && o.side !== s.side && o.lane === s.lane && o.hp > 0 && Math.abs(o.x - hit.x) <= wide)) this.hurt(o, { id: s.from, level: s.level, side: s.side }, def, o === hit);
      }
      return !hit && s.x > -0.5 && s.x < COLS + 0.5;
    });
  }

  private union(a: Fighter, b: Fighter): { id: BugId; level: number } | null {
    if (a.id === 'guardian' || b.id === 'guardian' || a.side !== b.side) return null;
    if (a.id === b.id) return a.level === b.level && a.level < maxStage(a.id) ? { id: a.id, level: a.level + 1 } : null;
    if (isHybrid(a.id) || isHybrid(b.id)) return null;
    const r = RECIPES.find(([p, q]) => (p === a.id && q === b.id) || (p === b.id && q === a.id));
    return r ? { id: r[2], level: Math.min(a.level, b.level, maxStage(r[2])) } : null;
  }

  /** Two that match and meet in a lane become one. */
  private join() {
    for (const a of this.fighters) for (const b of this.fighters) {
      if (a === b || a.lane !== b.lane || a.side !== b.side || a.hp <= 0 || b.hp <= 0 || Math.abs(a.x - b.x) > 0.5 || this.ahead(a, b.x) < 0) continue;
      const to = this.union(a, b);
      if (!to || a.id === 'guardian') continue;
      const maxHp = formOf(to.id, to.level).hp, health = Math.max(a.hp / a.maxHp, b.hp / b.maxHp);
      this.events.push({ type: 'merge', result: to.id, level: to.level, lane: b.lane, x: b.x, isNew: false, from: { id: a.id, level: a.level, lane: a.lane, x: a.x }, side: a.side });
      Object.assign(b, { ...to, key: this.nextKey++, cost: a.cost + b.cost, maxHp, hp: maxHp * health, cooldown: 0.3, bornAt: this.time, attackAt: -9, hitAt: -9, strikeAt: null });
      a.hp = 0; a.maxHp = 0; // gone into the other, not beaten
      this.fighters = this.fighters.filter((f) => f !== a);
      return;
    }
  }

  private bury() {
    for (const f of this.fighters) {
      if (f.hp > 0) continue;
      const foe = other(f.side);
      this.kills[foe] += 1;
      this.pay(foe, 10 * worth(f));
      if (f.id !== 'guardian') this.events.push({ type: 'unit-death', unit: f.id, level: f.level, lane: f.lane, x: f.x, side: f.side });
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

  /** The computer: answers the lane in most danger, evolves when it can, and pushes where it is ahead. */
  private think(side: Side) {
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
    if (this.random() > 0.35 + this.skill * 0.65) return; // hesitates now and then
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
      if (friends.some((f) => f.id === id && f.level === 1) || friends.some((f) => RECIPES.some(([p, q]) => (p === f.id && q === id) || (q === f.id && p === id)))) v += 90 * this.skill;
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
