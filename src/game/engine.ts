// The battle rules. No React, no images, no clock: call step(dt) and read the state.
import {
  AUTO_MERGE, BugDef, BugId, CAMPAIGN_WAVES, COLS, ENEMIES, EnemyId, GUARDIANS, GUARDIAN_SPEED, formOf, GuardianId, isHybrid,
  LANES, maxStage, NECTAR, RECIPES, REFUND, REST_BETWEEN_WAVES, ROLL_SPEED, SHOT_SPEED, ShotId, STARTER_TEAM, UNITS, UNIT_ORDER, UnitId, ENEMY_WINDUP, windupOf,
} from './data';
import type { Lesson } from './lessons';
import { matchup, Weather, WEATHERS, weatherBoost } from './types';

export type Mode = 'campaign' | 'infinite' | 'lesson';
export type Phase = 'prep' | 'wave' | 'won' | 'lost';

export interface Unit {
  key: number; id: BugId; level: number; lane: number; col: number; x: number; spent: number;
  hp: number; maxHp: number; cooldown: number; bornAt: number; attackAt: number; hitAt: number;
  /** When the attack in progress lands, or null between attacks. */
  strikeAt: number | null;
}
export interface Enemy {
  key: number; id: EnemyId; lane: number; x: number; hp: number; maxHp: number; cooldown: number;
  slowUntil: number; slowFactor: number; poisonUntil: number; poisonRate: number;
  bornAt: number; attackAt: number; hitAt: number; biting: boolean;
  /** When the bite now being swung lands. */
  biteAt: number | null;
}
export interface Shot { key: number; id: ShotId; from: BugId; level: number; boost: number; lane: number; x: number; firedAt: number;
  /** Rolling shots: the enemies already run over. */
  crushed?: number[] }
/** Who holds a lane. `front` is where our ground ends, in tiles; `heat` is how strongly it is held, 0 to 1. */
export interface Ground { front: number; heat: number; side: 'blue' | 'red' | null }
export interface Guardian { id: GuardianId; lane: number; x: number; state: 'ready' | 'charging' | 'spent'; startedAt: number }

export type GameEvent =
  | { type: 'place'; unit: UnitId; lane: number; x: number }
  | { type: 'recall'; lane: number; x: number }
  | { type: 'attack'; unit: BugId }
  | { type: 'strike'; unit: BugId; level: number; lane: number; x: number }
  | { type: 'merge'; result: BugId; level: number; lane: number; x: number; isNew: boolean; from: { id: BugId; level: number; lane: number; x: number } }
  | { type: 'auto-merge'; on: boolean }
  | { type: 'weather'; weather: Weather }
  | { type: 'hit'; by: BugId; lane: number; x: number; metal: boolean; matchup: number; shot?: ShotId;
    level: number;
    /** The enemy a shot struck, rather than one caught in its blast. */
    main: boolean }
  | { type: 'shatter'; unit: BugId; level: number; lane: number; x: number }
  | { type: 'enemy-bite'; prey: BugId; lane: number; x: number }
  | { type: 'enemy-death'; enemy: EnemyId; lane: number; x: number; bounty: number; trampled: boolean }
  | { type: 'unit-death'; unit: BugId; level: number; lane: number; x: number }
  | { type: 'nectar' }
  | { type: 'mend'; unit: BugId; level: number; lane: number; x: number; healed: { lane: number; x: number }[] }
  | { type: 'nectar-made'; unit: BugId; level: number; lane: number; x: number; amount: number }
  | { type: 'wave-start'; wave: number; final: boolean }
  | { type: 'wave-clear'; wave: number }
  | { type: 'guardian'; lane: number }
  | { type: 'ground'; lane: number; side: 'blue' | 'red' }
  | { type: 'won' }
  | { type: 'lost'; lane: number };

export const GUARDIAN_HOME = -0.65;
const BREACH_X = -0.1; // reaching this wakes the Guardian
const LOSE_X = -0.75; // reaching this with no Guardian left loses the battle
const SPAWN_X = COLS + 0.4;
const REACH = 0.62;

export type PlaceResult = 'ok' | 'taken' | 'poor' | 'recharging' | 'closed';

export class Battle {
  readonly mode: Mode;
  phase: Phase = 'prep';
  time = 0;
  wave = 0;
  /** Seconds until the next wave starts by itself. The first wave waits for Ready. */
  rest: number | null = null;
  nectar = NECTAR.start;
  kills = 0;
  units: Unit[] = [];
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  guardians: Guardian[] = GUARDIANS.map((id, lane) => ({ id, lane, x: GUARDIAN_HOME, state: 'ready', startedAt: 0 }));
  readyAt: Record<UnitId, number>;
  ground: Ground[] = Array.from({ length: LANES }, () => ({ front: COLS / 2, heat: 0, side: null }));
  spawns: { at: number; id: EnemyId; lane: number }[] = [];
  /** The bugs on the bar. */
  team: UnitId[];
  weather: Weather = 'clear';
  autoMerges = AUTO_MERGE.start;
  autoMergeUntil = -1;
  /** Hybrids made in this battle. */
  discovered: BugId[] = [];
  /** The lanes with a lawn, counted from the middle: 1, 3 or 5. */
  readonly open: number = LANES;
  /** The wave that wins the battle. Infinite battles have none. */
  readonly lastWave: number | null;
  private nextAutoMerge = 0;
  private forecast: Weather[] = [];
  private spawnTotal = 0;
  private events: GameEvent[] = [];
  private nextKey = 1;
  private nectarIn = NECTAR.tickEvery;
  private seed: number;

  constructor(mode: Mode = 'campaign', seed = Date.now(), team: UnitId[] = STARTER_TEAM, private readonly lesson?: Lesson) {
    this.team = [...(lesson?.team ?? team)];
    this.mode = mode;
    this.lastWave = lesson ? lesson.waves.length : mode === 'campaign' ? CAMPAIGN_WAVES : null;
    if (lesson) { this.open = lesson.open; this.nectar = lesson.nectar; if (lesson.open < LANES) this.autoMerges = 0; }
    this.seed = seed >>> 0;
    this.readyAt = Object.fromEntries(UNIT_ORDER.map((id) => [id, 0])) as Record<UnitId, number>;
  }

  isOpen(lane: number) { return Math.abs(lane - (LANES - 1) / 2) <= (this.open - 1) / 2; }

  get over() { return this.phase === 'won' || this.phase === 'lost'; }

  /** 0 to 1: how much of this wave has been spawned and beaten. */
  get waveProgress() {
    if (this.phase !== 'wave' || !this.spawnTotal) return 0;
    return 1 - (this.spawns.length + this.enemies.length) / this.spawnTotal;
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  unitAt(lane: number, col: number) { return this.units.find((u) => u.lane === lane && u.col === col); }

  canAfford(id: UnitId) { return this.nectar >= UNITS[id].cost; }

  /** 0 when the card is ready, up to 1 right after it is used. */
  rechargeLeft(id: UnitId) {
    return Math.max(0, Math.min(1, (this.readyAt[id] - this.time) / UNITS[id].recharge));
  }

  place(id: UnitId, lane: number, col: number): PlaceResult {
    if (this.over || lane < 0 || lane >= LANES || !this.isOpen(lane) || col < 0 || col >= COLS) return 'closed';
    if (this.unitAt(lane, col)) return 'taken';
    if (!this.canAfford(id)) return 'poor';
    if (this.time < this.readyAt[id]) return 'recharging';
    const def = UNITS[id];
    this.nectar -= def.cost;
    this.readyAt[id] = this.time + def.recharge;
    this.units.push({
      key: this.nextKey++, id, level: 1, lane, col, x: col + 0.5, spent: def.cost, hp: def.hp, maxHp: def.hp,
      cooldown: def.makes ? def.every / 2 : 0.5, bornAt: this.time, attackAt: -9, hitAt: -9, strikeAt: null,
    });
    this.events.push({ type: 'place', unit: id, lane, x: col + 0.5 });
    return 'ok';
  }

  /** Puts another bug on the bar, even in the middle of a wave. It has to recharge first once the battle has started. */
  swap(slot: number, id: UnitId) {
    if (this.over || slot < 0 || slot >= this.team.length || this.team[slot] === id) return false;
    const other = this.team.indexOf(id);
    if (other >= 0) this.team[other] = this.team[slot];
    else if (this.wave > 0) this.readyAt[id] = Math.max(this.readyAt[id], this.time + UNITS[id].recharge);
    this.team[slot] = id;
    return true;
  }

  refundFor(unit: Unit) {
    return Math.floor((unit.spent * REFUND * unit.hp) / unit.maxHp / 5) * 5;
  }

  recall(key: number) {
    const unit = this.units.find((u) => u.key === key);
    if (!unit || this.over) return 0;
    const refund = this.refundFor(unit);
    this.nectar = Math.min(NECTAR.max, this.nectar + refund);
    this.units = this.units.filter((u) => u !== unit);
    this.events.push({ type: 'recall', lane: unit.lane, x: unit.x });
    return refund;
  }

  /** What two placed bugs would become, or null if they don't go together. */
  mergeResult(a: Unit, b: Unit): { id: BugId; level: number } | null {
    if (a === b) return null;
    if (a.id === b.id) return a.level === b.level && a.level < maxStage(a.id) ? { id: a.id, level: a.level + 1 } : null;
    if (isHybrid(a.id) || isHybrid(b.id)) return null;
    const recipe = RECIPES.find(([p, q]) => (p === a.id && q === b.id) || (p === b.id && q === a.id));
    return recipe ? { id: recipe[2], level: Math.min(a.level, b.level, maxStage(recipe[2])) } : null;
  }

  /** Every bug on the lawn, one merge away or coming this wave, for loading its movement early. */
  formsInReach(card?: UnitId | null): string {
    const forms = new Set<string>([...this.enemies, ...this.spawns].map((e) => e.id));
    if (card) forms.add(`${card}:1`);
    this.units.forEach((a, i) => {
      forms.add(`${a.id}:${a.level}`);
      for (const b of this.units.slice(i + 1)) { const r = this.mergeResult(a, b); if (r) forms.add(`${r.id}:${r.level}`); }
    });
    return [...forms].sort().join(',');
  }

  partnersOf(unit: Unit) { return this.units.filter((u) => this.mergeResult(unit, u)); }

  /** Merges the first bug into the second, which keeps its tile. */
  merge(fromKey: number, intoKey: number): boolean {
    const from = this.units.find((u) => u.key === fromKey);
    const into = this.units.find((u) => u.key === intoKey);
    const result = from && into && !this.over ? this.mergeResult(from, into) : null;
    if (!from || !into || !result) return false;
    const health = Math.max(from.hp / from.maxHp, into.hp / into.maxHp);
    const maxHp = formOf(result.id, result.level).hp;
    const makes = formOf(result.id, result.level).makes;
    const isNew = isHybrid(result.id) && !this.discovered.includes(result.id);
    if (isNew) this.discovered.push(result.id);
    this.units = this.units.filter((u) => u !== from);
    Object.assign(into, {
      ...result, key: this.nextKey++, spent: from.spent + into.spent, maxHp, hp: Math.ceil(maxHp * health),
      cooldown: makes ? Math.min(from.cooldown, into.cooldown) : 0.4, bornAt: this.time, attackAt: -9, hitAt: -9, strikeAt: null,
    });
    this.events.push({ type: 'merge', ...{ result: result.id, level: result.level }, lane: into.lane, x: into.x, isNew, from: { id: from.id, level: from.level, lane: from.lane, x: from.x } });
    return true;
  }

  get autoMerging() { return this.time < this.autoMergeUntil; }

  startAutoMerge() {
    if (this.over || this.autoMerges <= 0 || this.autoMerging) return false;
    this.autoMerges -= 1;
    this.autoMergeUntil = this.time + AUTO_MERGE.seconds;
    this.nextAutoMerge = this.time;
    this.events.push({ type: 'auto-merge', on: true });
    return true;
  }

  /** Only merges within a lane, so it never leaves another lane undefended. */
  private stepAutoMerge(dt: number) {
    if (this.autoMergeUntil < 0) return;
    if (!this.autoMerging) {
      if (this.time - dt < this.autoMergeUntil) this.events.push({ type: 'auto-merge', on: false });
      return;
    }
    if (this.time < this.nextAutoMerge) return;
    this.nextAutoMerge = this.time + AUTO_MERGE.every;
    for (const a of this.units) for (const b of this.units) {
      if (a.lane === b.lane && a.col < b.col && this.mergeResult(a, b)) { this.merge(a.key, b.key); return; }
    }
  }

  /** The Ready button. Starts the next wave now. */
  startWave() {
    if (this.phase !== 'prep') return;
    this.wave += 1;
    this.phase = 'wave';
    this.rest = null;
    this.spawns = this.planWave(this.wave);
    this.spawnTotal = this.spawns.length;
    this.events.push({
      type: 'wave-start', wave: this.wave,
      final: this.wave === this.lastWave,
    });
  }

  step(dt: number) {
    if (this.over) return;
    this.time += dt;
    this.stepNectar(dt);
    if (this.phase === 'prep') {
      if (this.rest !== null) {
        this.rest -= dt;
        if (this.rest <= 0) this.startWave();
      }
    } else {
      this.stepSpawns();
    }
    this.stepAutoMerge(dt);
    this.stepUnits(dt);
    this.stepShots(dt);
    this.stepGuardians(dt);
    this.stepEnemies(dt);
    this.bury();
    this.stepGround(dt);
    if (this.phase === 'wave' && !this.spawns.length && !this.enemies.length) this.endWave();
  }

  private stepNectar(dt: number) {
    this.nectarIn -= dt;
    // Nectar waits until the first wave, so sitting on the setup screen earns nothing.
    if (this.wave === 0) { this.nectarIn = NECTAR.tickEvery; return; }
    if (this.nectarIn <= 0) {
      this.nectarIn += NECTAR.tickEvery;
      this.nectar = Math.min(NECTAR.max, this.nectar + NECTAR.perTick);
      this.events.push({ type: 'nectar' });
    }
  }

  private stepSpawns() {
    while (this.spawns.length && this.spawns[0].at <= this.time) {
      const s = this.spawns.shift()!;
      const hp = Math.round(ENEMIES[s.id].hp * this.toughness(this.wave));
      this.enemies.push({
        key: this.nextKey++, id: s.id, lane: s.lane, x: SPAWN_X, hp, maxHp: hp, cooldown: 0.3,
        slowUntil: 0, slowFactor: 1, poisonUntil: 0, poisonRate: 0,
        bornAt: this.time, attackAt: -9, hitAt: -9, biting: false, biteAt: null,
      });
    }
  }

  private stepUnits(dt: number) {
    for (const u of this.units) {
      const def = formOf(u.id, u.level);
      if (def.regen) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * def.regen * dt);
      if (def.mends) for (const v of this.units) {
        if (v !== u && Math.abs(v.lane - u.lane) <= 1 && Math.abs(v.col - u.col) <= 1) v.hp = Math.min(v.maxHp, v.hp + v.maxHp * def.mends * dt);
      }
      if (def.makes) { this.stepMaker(u, def, dt); continue; }
      if (!def.damage) { this.stepHealer(u, def, dt); continue; }
      u.cooldown -= dt;
      if (u.strikeAt === null && u.cooldown > 0) continue;
      if (u.strikeAt !== null && this.time < u.strikeAt) continue;
      const targets = this.enemies.filter(
        (e) => e.lane === u.lane && e.hp > 0 && e.x <= COLS + 0.1 && e.x > u.x - 0.4 && e.x - u.x <= def.range,
      );
      if (u.strikeAt === null) {
        if (!targets.length) { u.cooldown = 0; continue; }
        u.cooldown = def.every;
        u.attackAt = this.time;
        u.strikeAt = this.time + windupOf(def);
        this.events.push({ type: 'attack', unit: u.id });
        continue;
      }
      u.strikeAt = null;
      this.events.push({ type: 'strike', unit: u.id, level: u.level, lane: u.lane, x: u.x });
      const boost = weatherBoost(this.weather, def.types);
      if (def.shot) {
        this.shots.push({ key: this.nextKey++, id: def.shot, from: u.id, level: u.level, boost, lane: u.lane, x: u.x + 0.35, firedAt: this.time, crushed: def.rolls ? [] : undefined });
      } else {
        for (const e of targets) this.strike(e, u, def, boost, true);
      }
    }
  }

  /** The healing itself never stops; this is the pulse that shows it. */
  private stepHealer(u: Unit, def: BugDef, dt: number) {
    u.cooldown -= dt;
    if (u.strikeAt !== null) {
      if (this.time < u.strikeAt) return;
      u.strikeAt = null;
      const healed = this.units.filter((v) => v !== u && Math.abs(v.lane - u.lane) <= 1 && Math.abs(v.col - u.col) <= 1 && v.hp < v.maxHp);
      this.events.push({ type: 'mend', unit: u.id, level: u.level, lane: u.lane, x: u.x, healed: healed.map(({ lane, x }) => ({ lane, x })) });
    } else if (u.cooldown <= 0 && this.units.some((v) => v !== u && Math.abs(v.lane - u.lane) <= 1 && Math.abs(v.col - u.col) <= 1 && v.hp < v.maxHp)) {
      u.cooldown = def.every;
      u.attackAt = this.time;
      u.strikeAt = this.time + windupOf(def);
      this.events.push({ type: 'attack', unit: u.id });
    }
  }

  /** Nectar makers work once the first wave has started, like the Nectar that comes by itself. */
  private stepMaker(u: Unit, def: BugDef, dt: number) {
    if (this.wave === 0) return;
    u.cooldown -= dt;
    if (u.strikeAt !== null && this.time >= u.strikeAt) {
      u.strikeAt = null;
      this.nectar = Math.min(NECTAR.max, this.nectar + def.makes!);
      this.events.push({ type: 'nectar-made', unit: u.id, level: u.level, lane: u.lane, x: u.x, amount: def.makes! });
    } else if (u.strikeAt === null && u.cooldown <= 0) {
      u.cooldown = def.every;
      u.attackAt = this.time;
      u.strikeAt = this.time + windupOf(def);
      this.events.push({ type: 'attack', unit: u.id });
    }
  }

  private stepShots(dt: number) {
    const live: Shot[] = [];
    for (const s of this.shots) {
      if (s.crushed) { if (this.rollOn(s, dt)) live.push(s); continue; }
      const from = s.x;
      s.x += SHOT_SPEED * dt;
      let target: Enemy | undefined;
      for (const e of this.enemies) {
        if (e.lane !== s.lane || e.hp <= 0 || e.x < from - 0.45 || e.x > s.x + 0.2) continue;
        if (!target || e.x < target.x) target = e;
      }
      if (!target) {
        if (s.x < COLS + 0.6) live.push(s);
        continue;
      }
      const def = formOf(s.from, s.level);
      const hits = def.splash
        ? this.enemies.filter((e) => e.lane === s.lane && e.hp > 0 && Math.abs(e.x - target!.x) <= def.splash!)
        : [target];
      for (const e of hits) this.strike(e, { id: s.from, level: s.level }, def, s.boost, e === target, s.id);
    }
    this.shots = live;
  }

  /** Moves a boulder and hurts what it runs over. False once it has broken apart or left the lawn. */
  private rollOn(s: Shot, dt: number) {
    const def = formOf(s.from, s.level);
    const from = s.x;
    s.x += ROLL_SPEED * dt;
    const under = this.enemies.filter((e) => e.lane === s.lane && e.hp > 0 && !s.crushed!.includes(e.key) && e.x >= from - 0.45 && e.x <= s.x + 0.25);
    for (const e of under.sort((a, b) => a.x - b.x)) {
      s.crushed!.push(e.key);
      this.strike(e, { id: s.from, level: s.level }, def, s.boost, true, s.id);
      if (s.crushed!.length >= def.rolls!) { this.events.push({ type: 'shatter', unit: s.from, level: s.level, lane: s.lane, x: s.x }); return false; }
    }
    return s.x < COLS + 0.8;
  }

  private stepGuardians(dt: number) {
    for (const g of this.guardians) {
      if (g.state !== 'charging') continue;
      g.x += GUARDIAN_SPEED * dt;
      for (const e of this.enemies) if (e.lane === g.lane && e.x <= g.x + 0.6) e.hp = 0;
      if (g.x > COLS + 1) g.state = 'spent';
    }
  }

  private stepEnemies(dt: number) {
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (e.poisonUntil > this.time) {
        e.hp -= e.poisonRate * dt;
        if (e.hp <= 0) continue;
      }
      const def = ENEMIES[e.id];
      const mood = weatherBoost(this.weather, def.types);
      const pace = (e.slowUntil > this.time ? e.slowFactor : 1) * (1 + (mood - 1) / 2);
      e.cooldown -= dt * pace;
      const prey = e.x > COLS + 0.1 ? undefined : this.units.find((u) => u.lane === e.lane && u.hp > 0 && e.x >= u.x - 0.2 && e.x - u.x <= REACH);
      e.biting = !!prey;
      if (prey) {
        if (e.cooldown <= 0) {
          e.cooldown = def.every;
          e.attackAt = this.time;
          e.biteAt = this.time + ENEMY_WINDUP;
        }
        if (e.biteAt !== null && this.time >= e.biteAt) {
          e.biteAt = null;
          prey.hp -= def.bite * mood * matchup(def.types, formOf(prey.id, prey.level).types);
          prey.hitAt = this.time;
          this.events.push({ type: 'enemy-bite', prey: prey.id, lane: prey.lane, x: prey.x });
        }
        continue;
      }
      e.biteAt = null;
      e.x -= def.speed * pace * dt;
      const g = this.guardians[e.lane];
      if (e.x <= BREACH_X && g.state === 'ready') {
        g.state = 'charging';
        g.startedAt = this.time;
        this.events.push({ type: 'guardian', lane: e.lane });
      } else if (e.x <= LOSE_X && g.state === 'spent') {
        this.phase = 'lost';
        this.events.push({ type: 'lost', lane: e.lane });
        return;
      }
    }
  }

  private strike(e: Enemy, by: { id: BugId; level: number }, def: BugDef, boost: number, main: boolean, shot?: ShotId) {
    const m = matchup(def.types, ENEMIES[e.id].types);
    e.hp -= def.damage * boost * m;
    e.hitAt = this.time;
    // Heavy enemies are harder to shove.
    if (def.push) e.x = Math.min(COLS + 0.3, e.x + def.push * (ENEMIES[e.id].metal ? 0.5 : 1));
    if (def.slow) { e.slowUntil = this.time + def.slow.seconds; e.slowFactor = def.slow.factor; }
    if (def.poison) { e.poisonUntil = this.time + def.poison.seconds; e.poisonRate = def.poison.perSecond * boost * m; }
    this.events.push({ type: 'hit', by: by.id, level: by.level, main, lane: e.lane, x: e.x, metal: ENEMIES[e.id].metal, matchup: m, shot });
  }

  /** The lawn turns our color where we are winning and the enemy's where we are losing. */
  private stepGround(dt: number) {
    this.ground.forEach((g, lane) => {
      let ours = 0, theirs = 0, nearest = COLS + 1;
      for (const u of this.units) if (u.lane === lane) ours += (u.spent * (0.3 + 0.7 * u.hp / u.maxHp));
      for (const e of this.enemies) if (e.lane === lane) { theirs += ENEMIES[e.id].cost * 60 * (0.3 + 0.7 * e.hp / e.maxHp); nearest = Math.min(nearest, e.x); }
      // Enemies that have walked far onto the lawn count for more.
      if (theirs) theirs *= 1 + Math.max(0, COLS - nearest) / 4;
      const heat = Math.min(1, (ours + theirs) / 90);
      const share = ours + theirs ? ours / (ours + theirs) : 0.5;
      const front = Math.min(share * (COLS + 1), theirs ? nearest + 0.4 : COLS + 1);
      g.heat += Math.max(-dt * 0.6, Math.min(dt * 0.6, heat - g.heat));
      g.front += Math.max(-dt * 1.6, Math.min(dt * 1.6, front - g.front));
      const side = g.heat < 0.4 ? g.side : g.front > COLS * 0.62 ? 'blue' : g.front < COLS * 0.38 ? 'red' : g.side;
      if (side && side !== g.side) { if (g.side || side === 'red') this.events.push({ type: 'ground', lane, side }); g.side = side; }
    });
  }

  private bury() {
    if (this.enemies.some((e) => e.hp <= 0)) {
      for (const e of this.enemies) {
        if (e.hp > 0) continue;
        const bounty = ENEMIES[e.id].bounty;
        this.kills += 1;
        this.nectar = Math.min(NECTAR.max, this.nectar + bounty);
        this.events.push({ type: 'enemy-death', enemy: e.id, lane: e.lane, x: e.x, bounty, trampled: this.guardians[e.lane].state === 'charging' });
      }
      this.enemies = this.enemies.filter((e) => e.hp > 0);
    }
    if (this.units.some((u) => u.hp <= 0)) {
      for (const u of this.units) if (u.hp <= 0) this.events.push({ type: 'unit-death', unit: u.id, level: u.level, lane: u.lane, x: u.x });
      this.units = this.units.filter((u) => u.hp > 0);
    }
  }

  private endWave() {
    if (this.phase !== 'wave') return;
    this.events.push({ type: 'wave-clear', wave: this.wave });
    if (this.lastWave && this.wave >= this.lastWave) {
      this.phase = 'won';
      this.events.push({ type: 'won' });
      return;
    }
    this.phase = 'prep';
    this.rest = REST_BETWEEN_WAVES;
    if (this.wave % AUTO_MERGE.earnedEvery === 0) this.autoMerges += 1;
    if (!this.lesson) this.changeWeather();
  }

  /** Rolled as a wave ends, so there is time to prepare. Every weather comes up once before any repeats. */
  private changeWeather() {
    if (!this.forecast.length) this.forecast = this.shuffle(WEATHERS.filter((w) => w !== this.weather));
    this.weather = this.forecast.pop()!;
    this.events.push({ type: 'weather', weather: this.weather });
  }

  /** Enemy health grows every wave, and faster past wave 12, so infinite mode always ends. */
  toughness(wave: number) {
    return 1 + (wave - 1) * 0.06 + Math.max(0, wave - CAMPAIGN_WAVES) * 0.14;
  }

  private planWave(wave: number) {
    if (this.lesson) return this.sendOff(this.lesson.waves[wave - 1], 4);
    let budget = Math.round(2 + wave * 2 + wave * wave * 0.65);
    const picks: EnemyId[] = [];
    const pool = (Object.keys(ENEMIES) as EnemyId[]).filter((id) => ENEMIES[id].fromWave <= wave);
    while (budget > 0) {
      const options = pool.filter((id) => ENEMIES[id].cost <= budget);
      const id = options[Math.floor(this.random() * options.length)];
      picks.push(id);
      budget -= ENEMIES[id].cost;
    }
    // Bigger waves arrive faster: a wave takes about half a minute to walk on.
    return this.sendOff(picks, Math.min(3.4, 32 / picks.length));
  }

  private sendOff(picks: EnemyId[], gap: number) {
    let at = this.time + 1.5;
    let bag: number[] = [];
    return picks.map((id) => {
      // Lanes come from a shuffled bag, so no lane is ignored or flooded by bad luck.
      if (!bag.length) bag = this.shuffle(Array.from({ length: LANES }, (_, i) => i).filter((l) => this.isOpen(l)));
      const spawn = { at, id, lane: bag.pop()! };
      at += gap * (0.6 + this.random() * 0.8);
      return spawn;
    });
  }

  private shuffle<T>(items: T[]) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  private random() {
    this.seed = (this.seed + 0x6d2b79f5) >>> 0;
    let t = this.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}
