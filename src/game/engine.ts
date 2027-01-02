// The battle rules. No React, no images, no clock: call step(dt) and read the state.
import {
  ALPHAS_FROM, AUTO_MERGE_EVERY, Build, BUILDS, isTwin, kindsOf, mergedPower, GALE, isSolo, NUKE, WIZARD, POWER_GIFTS, GROWTH, RUNTS_FROM, BugDef, BugId, BUGS, EVOLUTIONS, furor, isComing, CAMPAIGN_WAVES, COLS, ENEMIES, EnemyId, BOSS_EVERY, BOSSES, GUARDIANS, GUARDIAN_SPEED, isBoss, MOVE, formOf, GuardianId, isHybrid,
  LANES, maxStage, NECTAR, Power, PowerId, POWER_FULL, POWER_IDS, POWER_SLOTS, POWERS, QUAKE_DAMAGE, RECIPES, REFUND, REST_BETWEEN_WAVES, ROLL_SPEED, SHOT_SPEED, ShotId, STARTER_GUARD, STARTER_TEAM, UNITS, UNIT_ORDER, UnitId, ENEMY_WINDUP, windupOf, EnemyDef, turned, ZOMBIES,
} from './data';
import { countBeaten, type Fame, together, warmUp } from './gearskins';
import { NIGHT_EVERY, LEVEL_POWER, running } from './data';
import { other, tuned } from './tuned';
import { type Armed, type Bolt, fire, flyBolt, type Foe } from './arms';
import { better, canWear, chargeOf, fitted, type Gear, type Outfit, type Worn, GEAR_KINDS, FIND_EVERY } from './gear';
import type { Lesson } from './lessons';
import { comboOf } from './combos';
import type { Group, Level } from './campaign';
import { matchup, Weather, WEATHERS, weatherBoost } from './types';

export type Mode = 'campaign' | 'infinite' | 'zombie' | 'lesson';
export type Phase = 'prep' | 'wave' | 'won' | 'lost';

export interface Unit extends Fame {
  /** When each weapon may strike again. */ armAt?: Armed['armAt'];
  key: number; id: BugId; level: number; lane: number; col: number; x: number; spent: number;
  hp: number; maxHp: number; cooldown: number; bornAt: number; attackAt: number; hitAt: number;
  /** When the attack in progress lands, or null between attacks. */
  strikeAt: number | null;
  /** When it may be moved again. */
  moveAt?: number;
  /** Weapon and armor, and how many bites the shield has stopped this wave. */
  gear?: Worn; blocked?: number;
  /** Unseen in the fog until its first strike of a wave. */
  hidden?: boolean;
  /** Attacks made, for bugs whose two attacks take turns. */
  swings?: number;
}
/** A soldier sent up the lane by a queen. */
export interface Troop { key: number; from: number; id: BugId; level: number; lane: number; x: number; hp: number; maxHp: number; damage: number; bornAt: number; attackAt: number; strikeAt: number | null; hitAt: number; marching: boolean }
export interface Enemy {
  key: number; id: EnemyId; lane: number; x: number; hp: number; maxHp: number; cooldown: number;
  slowUntil: number; slowFactor: number; poisonUntil: number; poisonRate: number;
  bornAt: number; attackAt: number; hitAt: number; biting: boolean;
  /** When the bite now being swung lands. */
  biteAt: number | null;
  /** Tiles still to slide back, blown by a gale. */
  shove?: number;
  /** Shaken by an earthquake: cannot move or bite until then. */
  stunUntil?: number;
  /** Frozen or dazed by a bug's hit, not an earthquake: for the look of it. */
  frozen?: boolean;
  /** Its armor is off until then. */
  bareUntil?: number;
  /** Too soon to be blown away again. */
  heldUntil?: number;
  /** Fights its own side until then. */
  mutinyUntil?: number;
  /** A mutineer facing back toward its own side. */
  turned?: boolean;
  /** Has used its hop. */
  hopped?: boolean; hopAt?: number;
  /** A boss calls its next followers then. */
  callAt?: number;
  /** A charging boss lowers its head from `windAt`; `ram` holds the tiles still to run and who was hit. */
  chargeAt?: number; windAt?: number; ram?: { left: number; hit: number[] };
  /** Zombie mode: back from the dead, and the bug of the player's it once was. */
  risen?: boolean; was?: { id: BugId; level: number };
  /** Bigger or smaller than its kind usually is. */
  build?: Build;
  /** Finished off by fire, so it stays down. */
  burnt?: boolean;
  /** Alphas carry some, for the look of it. */
  gear?: Worn;
}
/** Zombie mode: something lies here and will climb out. */
export interface Grave { key: number; lane: number; x: number; at: number; id: EnemyId; hp: number; was?: { id: BugId; level: number }; build?: Build }
/** Poison on the ground that hurts every enemy crossing it. */
export interface Pool { key: number; lane: number; x: number; until: number; rate: number }
export interface Shot { key: number; /** The bug that fired it. */ by?: number; id: ShotId; from: BugId; level: number; gear?: Worn; boost: number; lane: number; x: number; firedAt: number;
  /** Rolling shots: the enemies already run over. */
  crushed?: number[];
  /** Shots from All Directions fly across lanes: columns and lanes per second. */
  vx?: number; vy?: number }
/** Who holds a lane. `front` is where our ground ends, in tiles; `heat` is how strongly it is held, 0 to 1. */
export interface Ground { front: number; heat: number; side: 'blue' | 'red' | null }
export interface Guardian { id: GuardianId; lane: number; x: number; state: 'ready' | 'charging' | 'spent'; startedAt: number; charges?: number; gear?: Worn; armAt?: Armed['armAt'] }

/** What only some bugs can do: a hit that counts twice, a freeze, a broken freeze, eating an enemy whole, a shaken lawn, a lightning storm,
 * a sprung trap, armor torn off, shared health, a new soldier, a puddle, a beam down the lane, a cut across lanes. */
export type Feat = 'double' | 'stun' | 'shatters' | 'swallow' | 'quake' | 'storm' | 'trap' | 'strip' | 'leech' | 'soldier' | 'soldier-hit' | 'soldier-death' | 'pool' | 'beam' | 'cleave' | 'reflect' | 'blow';

export type GameEvent =
  | { type: 'place'; unit: UnitId; lane: number; x: number }
  | { type: 'move'; lane: number; x: number; swapped: boolean }
  | { type: 'boss'; enemy: EnemyId; lane: number }
  | { type: 'alpha'; enemy: EnemyId; lane: number }
  | { type: 'boss-call'; lane: number; x: number }
  | { type: 'charge-ready' | 'charge' | 'charge-stopped'; lane: number; x: number }
  | { type: 'charge-hit'; prey: BugId; level: number; lane: number; x: number }
  /** Weather combos: lightning, extra Nectar, an ambush, a double hit, a new pool. */
  | { type: 'combo'; combo: string; lane: number; x: number; hits?: number[]; amount?: number }
  | { type: 'feat'; feat: Feat; unit: BugId; level: number; lane: number; x: number; hits?: { lane: number; x: number }[] }
  | { type: 'night'; night: boolean }
  | { type: 'hop'; lane: number; x: number }
  | { type: 'recall'; lane: number; x: number }
  | { type: 'attack'; unit: BugId }
  | { type: 'strike'; unit: BugId; level: number; lane: number; x: number }
  | { type: 'merge'; result: BugId; level: number; lane: number; x: number; isNew: boolean; from: { id: BugId; level: number; lane: number; x: number } }
  | { type: 'power'; power: PowerId; tier: number; /** The whole of a mixed power-up, told once. */ mix?: Power }
  | { type: 'nuke' }
  | { type: 'wizard' }
  | { type: 'power-over'; power: PowerId }
  | { type: 'power-earned'; power: PowerId; tier: number; slot: number }
  | { type: 'power-merged'; power: PowerId; tier: number; slot: number }
  | { type: 'traitor-bite'; lane: number; x: number; prey: EnemyId }
  | { type: 'weather'; weather: Weather }
  | { type: 'hit'; by: BugId; lane: number; x: number; metal: boolean; matchup: number; shot?: ShotId;
    level: number;
    /** Who struck and with what, for skins that show it, and whether it was the last blow. */ key?: number; gear?: Worn; last?: boolean;
    /** The enemy a shot struck, rather than one caught in its blast. */
    main: boolean }
  | { type: 'shatter'; unit: BugId; level: number; lane: number; x: number }
  | { type: 'enemy-bite'; prey: BugId; level: number; lane: number; x: number }
  | { type: 'enemy-death'; enemy: EnemyId; lane: number; x: number; bounty: number; trampled: boolean; risen?: boolean; was?: { id: BugId; level: number }; build?: Build }
  | { type: 'rise'; lane: number; x: number }
  | { type: 'unit-death'; unit: BugId; level: number; lane: number; x: number; gear?: Worn; beaten?: number }
  /** A shield stopped a bite. */
  | { type: 'blocked'; lane: number; x: number }
  | { type: 'gear-found'; gear: Gear }
  | { type: 'nectar' }
  | { type: 'mend'; unit: BugId; level: number; lane: number; x: number; healed: { lane: number; x: number }[] }
  | { type: 'nectar-made'; unit: BugId; level: number; lane: number; x: number; amount: number }
  | { type: 'wave-start'; wave: number; final: boolean }
  | { type: 'wave-clear'; wave: number }
  /** A worn weapon goes off, and hits. `key` is who wears it. */
  | { type: 'arm'; gear: Gear; lane: number; x: number; key: number }
  | { type: 'arm-hit'; gear: Gear; lane: number; x: number; key: number; last: boolean; main: boolean }
  | { type: 'guardian'; lane: number; id: GuardianId }
  | { type: 'ground'; lane: number; side: 'blue' | 'red' }
  | { type: 'won' }
  | { type: 'lost'; lane: number };

export const GUARDIAN_HOME = -0.65;
const BREACH_X = -0.1; // reaching this wakes the Guardian
const LOSE_X = -0.75; // reaching this with no Guardian left loses the battle
/** Enemies are tougher than bugs, so their bites on each other count for more. */
const TRAITOR_BITE = 2.5;
const SPAWN_X = COLS + 0.4;
const REACH = 0.62;
/** The extra ways a shooter fires with All Directions: the two forward slants first. */
/** The bugs that ever change what is around them. The rest need not be asked. */
const having = (what: string) => new Set((Object.keys(BUGS) as BugId[]).filter((id) => JSON.stringify([BUGS[id], EVOLUTIONS[id as UnitId]]).includes(`"${what}"`)));
const GLOWS = having('aura'), CHILLS = having('chills');
/** Soldier termites: tiles a second, and seconds between bites. */
const TROOP = { speed: 0.5, every: 1 };
const WAYS: [number, number][] = [[0.75, -0.65], [0.75, 0.65], [0, -1], [0, 1], [-1, 0], [-0.75, -0.65], [-0.75, 0.65]];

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
  /** What worn weapons have fired. */
  bolts: Bolt[] = [];
  graves: Grave[] = [];
  pools: Pool[] = [];
  troops: Troop[] = [];
  /** Turned on in the test tools: the hybrids that aren't painted yet can be merged too. */
  testNew = false;
  /** Set by the test tools; otherwise day and night take turns. */
  testNight: boolean | null = null;
  guardians: Guardian[] = STARTER_GUARD.map((id, lane) => ({ id, lane, x: GUARDIAN_HOME, state: 'ready', startedAt: 0 }));
  readyAt: Record<UnitId, number>;
  ground: Ground[] = Array.from({ length: LANES }, () => ({ front: COLS / 2, heat: 0, side: null }));
  spawns: { at: number; id: EnemyId; lane: number; build?: Build }[] = [];
  /** The bugs on the bar. */
  team: UnitId[];
  weather: Weather = 'clear';
  /** The power-ups being carried. */
  powers: (Power | null)[] = Array.from({ length: POWER_SLOTS }, () => null);
  /** Powers at work now. */
  /** One nuke a battle. `nukeAt` is when the falling one lands. */
  nuked = false;
  nukeAt: number | null = null;
  /** The same for the wizard and his staff. */
  wizarded = false;
  wizardAt: number | null = null;
  active: Partial<Record<PowerId, { tier: 1 | 2 | 3; until: number }>> = {};
  /** Hybrids made in this battle. */
  discovered: BugId[] = [];
  /** The lanes with a lawn, counted from the middle: 1, 3 or 5. */
  readonly open: number = LANES;
  /** The wave that wins the battle. Infinite battles have none. */
  readonly lastWave: number | null;
  /** Set only by the test tools. */
  testRich = false;
  testUndying = false;
  private nextAutoMerge = 0;
  private forecast: Weather[] = [];
  private spawnTotal = 0;
  private events: GameEvent[] = [];
  private nextKey = 1;
  private nectarIn = NECTAR.tickEvery;
  private seed: number;

  constructor(mode: Mode = 'campaign', seed = Date.now(), team: UnitId[] = STARTER_TEAM, private readonly lesson?: Lesson, powers: Power[] = [{ id: 'auto-merge', tier: 1 }], guard: GuardianId[] = STARTER_GUARD, private outfit: Outfit = {}, readonly level?: Level) {
    if (lesson) this.outfit = {};
    this.guardians.forEach((g, i) => { g.id = guard[i] ?? g.id; g.gear = this.outfit[g.id]; g.charges = GUARDIANS[g.id].again ? 2 : 1; });
    this.team = [...(lesson?.team ?? team)];
    this.mode = mode;
    this.lastWave = lesson ? lesson.waves.length : level ? level.waves.length : mode === 'campaign' ? CAMPAIGN_WAVES : mode === 'zombie' ? ZOMBIES.waves : null;
    if (mode === 'zombie') this.nectar = ZOMBIES.start;
    if (level) { this.nectar = level.nectar; this.weather = level.weather[0]; }
    if (lesson) { this.open = lesson.open; this.nectar = lesson.nectar; powers = lesson.powers ?? []; }
    powers.slice(0, POWER_SLOTS).forEach((p, i) => { this.powers[i] = { ...p }; });
    this.seed = seed >>> 0;
    this.readyAt = Object.fromEntries(UNIT_ORDER.map((id) => [id, 0])) as Record<UnitId, number>;
  }

  isOpen(lane: number) { return Math.abs(lane - (LANES - 1) / 2) <= (this.open - 1) / 2; }

  /** What an enemy is made of. A fallen bug of ours that has turned is worked out from what it was. */
  defOf(e: { id: EnemyId; build?: Build; was?: { id: BugId; level: number } }): EnemyDef { return e.was ? turned(e.was.id, e.was.level) : this.built(e); }
  private built(e: { id: EnemyId; build?: Build }): EnemyDef {
    const d = ENEMIES[e.id], b = e.build && BUILDS[e.build];
    return b ? { ...d, bite: d.bite * b.bite, speed: d.speed * b.speed, bounty: Math.ceil(d.bounty * b.bounty) } : d;
  }
  /** Enemies still to beat, those under the ground included. */
  get left() { return this.enemies.length + this.spawns.length + this.graves.length; }

  /** Three waves by day, then three by night. It is known before the wave, like the weather. */
  get night() {
    if (this.testNight !== null) return this.testNight;
    if (this.mode === 'zombie') return true;
    if (this.lesson) return false;
    if (this.level) return !!this.level.night;
    return Math.floor((Math.max(1, this.phase === 'prep' ? this.wave + 1 : this.wave) - 1) / NIGHT_EVERY) % 2 === 1;
  }
  /** What a bug can do right now. */
  defNow(u: { id: BugId; level: number; gear?: Worn }) { return tuned(u.id, u.level, u.gear, this); }

  get over() { return this.phase === 'won' || this.phase === 'lost'; }

  /** 0 to 1: how much of this wave has been spawned and beaten. */
  get waveProgress() {
    if (this.phase !== 'wave' || !this.spawnTotal) return 0;
    return Math.max(0, 1 - this.left / this.spawnTotal);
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
    const def = UNITS[id], gear = this.outfit[id], hp = fitted(id, 1, gear).hp;
    this.nectar -= def.cost;
    this.readyAt[id] = this.time + def.recharge;
    this.units.push({
      key: this.nextKey++, id, level: 1, lane, col, x: col + 0.5, spent: def.cost, hp, maxHp: hp, gear,
      cooldown: def.makes ? def.every / 2 : 0.5, bornAt: this.time, attackAt: -9, hitAt: -9, strikeAt: null, hidden: comboOf(id, this.weather)?.id === 'ambush',
    });
    this.events.push({ type: 'place', unit: id, lane, x: col + 0.5 });
    return 'ok';
  }

  /** New weapons and armor, also for the bugs already standing. */
  wear(outfit: Outfit) {
    if (this.lesson) return;
    this.outfit = outfit;
    for (const g of this.guardians) g.gear = outfit[g.id];
    for (const u of this.units) if (canWear(u.id)) {
      const share = u.hp / u.maxHp;
      u.gear = outfit[u.id];
      u.maxHp = fitted(u.id, u.level, u.gear).hp;
      u.hp = u.maxHp * share;
    }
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

  /** Why a bug can't be moved to a tile, or 'ok'. Moving onto another bug swaps the two. */
  move(key: number, lane: number, col: number): 'ok' | 'closed' | 'resting' {
    const u = this.units.find((x) => x.key === key);
    if (!u || this.over || lane < 0 || lane >= LANES || !this.isOpen(lane) || col < 0 || col >= COLS || (u.lane === lane && u.col === col)) return 'closed';
    const other = this.unitAt(lane, col);
    // Between waves the lawn can be rearranged freely.
    if (this.phase === 'wave' && [u, other].some((x) => (x?.moveAt ?? 0) > this.time)) return 'resting';
    const put = (x: Unit, l: number, c: number) => {
      Object.assign(x, { lane: l, col: c, x: c + 0.5, strikeAt: null, attackAt: -9, bornAt: this.time, moveAt: this.time + MOVE.again });
      x.cooldown = Math.max(x.cooldown, MOVE.settle);
    };
    if (other) put(other, u.lane, u.col);
    put(u, lane, col);
    this.events.push({ type: 'move', lane, x: u.x, swapped: !!other });
    return 'ok';
  }

  /** What two placed bugs would become, or null if they don't go together. */
  mergeResult(a: Unit, b: Unit): { id: BugId; level: number } | null {
    if (a === b) return null;
    if (a.id === b.id) return a.level === b.level && a.level < maxStage(a.id) ? { id: a.id, level: a.level + 1 } : null;
    if (isHybrid(a.id) || isHybrid(b.id)) return null;
    const recipe = RECIPES.find(([p, q]) => (p === a.id && q === b.id) || (p === b.id && q === a.id));
    if (recipe && isComing(recipe[2]) && !this.testNew) return null;
    return recipe ? { id: recipe[2], level: Math.min(a.level, b.level, maxStage(recipe[2])) } : null;
  }

  /** Every bug on the lawn, one merge away or coming this wave, for loading its movement early. */
  formsInReach(card?: UnitId | null): string {
    const forms = new Set<string>([...this.enemies, ...this.spawns].map((e) => e.id));
    // Between waves, whatever may come next, so nothing is loaded while the bugs fight.
    if (this.phase === 'prep') {
      if (this.lesson) this.lesson.waves[this.wave]?.forEach((id) => forms.add(id));
      else if (this.level) this.level.waves[this.wave]?.forEach((g) => forms.add(g.id));
      else for (const id of Object.keys(ENEMIES) as EnemyId[]) if (ENEMIES[id].fromWave <= this.wave + 1 && !isBoss(id)) forms.add(id);
    }
    // Those that may rise tonight.
    if (this.mode === 'zombie') {
      for (const e of this.enemies) if (!e.risen && e.hp < e.maxHp) forms.add(`zombie-${e.id}`);
      for (const e of [...this.graves, ...this.enemies.filter((x) => x.risen)]) forms.add(`zombie-${e.was?.id ?? e.id}`);
    }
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
    const gear = better(from.gear, into.gear);
    const maxHp = fitted(result.id, result.level, gear).hp;
    const makes = formOf(result.id, result.level).makes;
    const isNew = isHybrid(result.id) && !this.discovered.includes(result.id);
    if (isNew) this.discovered.push(result.id);
    this.units = this.units.filter((u) => u !== from);
    Object.assign(into, {
      ...result, ...together(from, into, this.time), gear, blocked: Math.min(from.blocked ?? 0, into.blocked ?? 0), key: this.nextKey++, spent: from.spent + into.spent, maxHp, hp: Math.ceil(maxHp * health),
      cooldown: makes ? Math.min(from.cooldown, into.cooldown) : 0.4, bornAt: this.time, attackAt: -9, hitAt: -9, strikeAt: null,
    });
    this.events.push({ type: 'merge', ...{ result: result.id, level: result.level }, lane: into.lane, x: into.x, isNew, from: { id: from.id, level: from.level, lane: from.lane, x: from.x } });
    return true;
  }

  powerOn(id: PowerId) { const p = this.active[id]; return p && this.time < p.until ? p.tier : 0; }

  /** All Nectar earned while a Nectar Rush lasts is worth more. */
  private earn(amount: number) {
    const got = amount * (this.powerOn('nectar-rush') + 1);
    this.nectar = Math.min(NECTAR.max, this.nectar + got);
    return got;
  }

  /** One power-up for each wave held, a better one now and then. With no free slot it merges, or turns into Nectar. */
  private earnPower() {
    const id = POWER_GIFTS[Math.floor(this.random() * POWER_GIFTS.length)];
    this.givePower({ id, tier: this.wave % 5 === 0 ? 2 : 1 });
    // Beating a boss also wins a nuke, if there is a free slot for it.
    if (!this.level && this.wave % (this.mode === 'zombie' ? ZOMBIES.bossEvery : BOSS_EVERY) === 0 && !this.nuked && this.powers.includes(null) && !this.powers.some((p) => p?.id === 'nuke')) this.givePower({ id: 'nuke', tier: 1 });
    if (WIZARD.painted) this.maybeWizard();
  }
  /** Very rarely, a wizard. He never takes the place of something else. */
  maybeWizard() {
    if (this.wizarded || this.wave < WIZARD.fromWave || !this.powers.includes(null) || this.powers.some((p) => p?.id === 'wizard')) return;
    const boss = this.wave % (this.mode === 'zombie' ? ZOMBIES.bossEvery : BOSS_EVERY) === 0;
    if (this.random() < (boss ? WIZARD.afterBoss : WIZARD.afterWave)) this.givePower({ id: 'wizard', tier: 1 });
  }

  /** Is there a free slot, or a twin to merge with? */
  hasRoomFor(p: Power) { return !this.over && (this.powers.includes(null) || this.powers.some((q) => q && isTwin(p, q))); }

  givePower(p: Power) {
    let slot = this.powers.indexOf(null);
    if (slot < 0) {
      slot = this.powers.findIndex((q) => q && isTwin(p, q));
      if (slot < 0) { this.earn(POWER_FULL); return false; }
      this.powers[slot] = mergedPower(p, this.powers[slot]!)!;
      this.events.push({ type: 'power-merged', power: p.id, tier: p.tier + 1, slot });
      return true;
    }
    this.powers[slot] = { ...p };
    this.events.push({ type: 'power-earned', power: p.id, tier: p.tier, slot });
    return true;
  }

  /** The slot this one would merge with, or -1. */
  powerPartner(slot: number) {
    const p = this.powers[slot];
    return p ? this.powers.findIndex((q, i) => i !== slot && q && isTwin(p, q)) : -1;
  }
  /** The slots this one can be merged with, alike or not. */
  powerPartners(slot: number) {
    const p = this.powers[slot];
    return p ? this.powers.flatMap((q, i) => (i !== slot && q && mergedPower(p, q) ? [i] : [])) : [];
  }

  mergePowers(from: number, into: number) {
    const a = this.powers[from], b = this.powers[into];
    const both = a && b && from !== into ? mergedPower(a, b) : null;
    if (this.over || !b || !both) return false;
    this.powers[from] = null;
    this.powers[into] = both;
    this.events.push({ type: 'power-merged', power: b.id, tier: both.tier, slot: into });
    return true;
  }

  usePower(slot: number) {
    const p = this.powers[slot];
    if (this.over || !p) return false;
    const kinds = kindsOf(p);
    const here = this.enemies.filter((e) => e.hp > 0);
    // These two do nothing without enemies, so they are not wasted on an empty lawn.
    if (!here.length && kinds.some((id) => id === 'earthquake' || id === 'mutiny' || id === 'shockwave' || isSolo(id))) return false;
    if ((p.id === 'nuke' && this.nuked) || (p.id === 'wizard' && this.wizarded)) return false;
    this.powers[slot] = null;
    kinds.forEach((id, i) => { this.events.push({ type: 'power', power: id, tier: p.tier, ...(p.with && !i ? { mix: p } : null) }); this.unleash({ id, tier: p.tier }, here); });
    return true;
  }

  private unleash(p: Power, here: Enemy[]) {
    const seconds = POWERS[p.id].seconds[p.tier - 1];
    if (p.id === 'nuke') { this.nuked = true; this.nukeAt = this.time + NUKE.falls; return; }
    if (p.id === 'wizard') { this.wizarded = true; this.wizardAt = this.time + WIZARD.lands; return; }
    if (p.id === 'shockwave') {
      const front = here.reduce((a, b) => (b.x < a.x ? b : a));
      for (const e of here) {
        if (p.tier === 1 && e.lane !== front.lane) continue;
        e.shove = GALE.push[p.tier - 1] * (isBoss(e.id) ? 0.5 : 1);
        e.biteAt = null; e.biting = false;
        if (seconds) { e.slowUntil = this.time + seconds; e.slowFactor = GALE.slow; }
      }
      return;
    }
    if (p.id === 'earthquake') {
      for (const e of here) { e.hp -= QUAKE_DAMAGE[p.tier - 1]; e.hitAt = this.time; this.hold(e, seconds); }
      return;
    }
    if (p.id === 'mutiny') {
      const closest = [...here].sort((a, b) => a.x - b.x);
      const many = p.tier === 1 ? 3 : p.tier === 2 ? Math.ceil(closest.length / 2) : closest.length;
      for (const e of closest.slice(0, many)) { e.mutinyUntil = Math.max(e.mutinyUntil ?? 0, this.time + seconds); e.biteAt = null; }
    }
    this.active[p.id] = running(this.active[p.id], p, this.time, seconds);
    if (p.id === 'auto-merge') this.nextAutoMerge = this.time;
  }

  /** Everything on the lawn goes, on both sides. Guardians stand; bosses lose half their health. */
  private explode() {
    this.nukeAt = null;
    this.shots = [];
    this.bolts = [];
    for (const e of this.enemies) {
      if (isBoss(e.id)) { e.hp -= e.maxHp * NUKE.boss; e.hitAt = this.time; e.biteAt = null; } else e.hp = 0;
      e.burnt = true;
    }
    for (const u of this.units) {
      this.nectar = Math.min(NECTAR.max, this.nectar + Math.round(u.spent * REFUND));
      this.events.push({ type: 'unit-death', unit: u.id, level: u.level, lane: u.lane, x: u.x, gear: u.gear });
    }
    for (const t of this.troops) this.feat('soldier-death', t, t.lane, t.x);
    this.units = [];
    this.troops = [];
    this.pools = [];
    this.graves = [];
    this.events.push({ type: 'nuke' });
  }

  /** The staff lands: every enemy goes, bosses too, and none rises again. */
  private smash() {
    this.wizardAt = null;
    for (const e of this.enemies) { e.hp = 0; e.burnt = true; }
    this.events.push({ type: 'wizard' });
  }

  private stepPowers() {
    if (this.wizardAt !== null && this.time >= this.wizardAt) this.smash();
    if (this.nukeAt !== null && this.time >= this.nukeAt) this.explode();
    for (const id of POWER_IDS) {
      const p = this.active[id];
      if (p && this.time >= p.until) { delete this.active[id]; this.events.push({ type: 'power-over', power: id }); }
    }
    const tier = this.powerOn('auto-merge');
    if (!tier || this.time < this.nextAutoMerge) return;
    this.nextAutoMerge = this.time + AUTO_MERGE_EVERY / (tier === 3 ? 2 : 1);
    // The bug nearer the front keeps its tile. The first tier never leaves another lane undefended.
    for (const a of this.units) for (const b of this.units) {
      if ((a.lane === b.lane ? a.col < b.col : tier > 1 && a.x <= b.x) && this.mergeResult(a, b)) { this.merge(a.key, b.key); return; }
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
    this.stepPowers();
    this.stepUnits(dt);
    if (this.troops.length) this.stepTroops(dt);
    this.stepShots(dt);
    this.stepArms(dt);
    this.stepGuardians(dt);
    this.stepEnemies(dt);
    if (this.pools.length) {
      this.pools = this.pools.filter((p) => p.until > this.time);
      for (const p of this.pools) for (const e of this.enemies) if (e.lane === p.lane && Math.abs(e.x - p.x) < 0.6) { if (e.poisonUntil <= this.time) e.poisonRate = 0; e.hp -= p.rate * dt; e.poisonUntil = Math.max(e.poisonUntil, this.time + 0.1); }
    }
    if (this.testRich) this.nectar = NECTAR.max;
    if (this.testUndying) for (const u of this.units) u.hp = Math.max(1, u.hp);
    this.bury();
    this.stepGround(dt);
    this.stepGraves();
    if (this.phase === 'wave' && !this.left) this.endWave();
  }

  private stepNectar(dt: number) {
    this.nectarIn -= dt;
    // Nectar waits until the first wave, so sitting on the setup screen earns nothing.
    if (this.wave === 0) { this.nectarIn = NECTAR.tickEvery; return; }
    if (this.nectarIn <= 0) {
      this.nectarIn += NECTAR.tickEvery;
      this.earn(NECTAR.perTick);
      this.events.push({ type: 'nectar' });
    }
  }

  private stepSpawns() {
    while (this.spawns.length && this.spawns[0].at <= this.time) {
      const s = this.spawns.shift()!;
      this.spawn(s.id, s.lane, s.build);
    }
  }

  private stepUnits(dt: number) {
    const lit = this.units.filter((v) => GLOWS.has(v.id) && v.hp > 0 && this.defNow(v).aura);
    for (const u of this.units) {
      const def = this.defNow(u);
      if (def.regen) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * def.regen * dt);
      if (def.mends) for (const v of this.units) {
        if (v !== u && Math.abs(v.lane - u.lane) <= 1 && Math.abs(v.col - u.col) <= 1) v.hp = Math.min(v.maxHp, v.hp + v.maxHp * def.mends * dt);
      }
      // What the bugs around it lend.
      let faster = 0, crit = 0, clear = def.steady;
      for (const v of lit) {
        const a = this.defNow(v).aura!;
        if (Math.abs(v.lane - u.lane) > a.radius || Math.abs(v.col - u.col) > a.radius) continue;
        if (v !== u) faster = Math.max(faster, a.faster ?? 0);
        crit = Math.max(crit, a.crit ?? 0);
        clear ||= a.clears && this.weather === 'fog';
      }
      const combo = comboOf(u.id, this.weather);
      if (def.lurks) u.hidden = u.strikeAt === null && (!u.swings || u.cooldown <= dt);
      else if (u.hidden && combo?.id !== 'ambush') u.hidden = false;
      const rush = dt * (1 + faster);
      if (def.summons) { this.stepQueen(u, def, rush); continue; }
      if (def.makes) { this.stepMaker(u, def, rush); continue; }
      if (!def.damage) { this.stepHealer(u, def, rush); continue; }
      u.cooldown -= rush;
      if (u.strikeAt === null && u.cooldown > 0) continue;
      if (u.strikeAt !== null && this.time < u.strikeAt) continue;
      const now = def.turns && (u.swings ?? 0) % 2 ? other(def) : def;
      const wide = this.powerOn('all-directions'), beside = Math.max(now.cleaves ?? 0, wide ? (now.shot && wide > 1 ? LANES : 1) : 0);
      const targets = this.enemies.filter(
        (e) => (now.storms || Math.abs(e.lane - u.lane) <= beside) && e.hp > 0 && e.x <= COLS + 0.1 && (now.storms || (e.x > u.x - (wide > 1 && now.shot ? COLS : 0.4) && e.x - u.x <= now.range)) && (!now.lurks || this.isHeavy(e)),
      );
      if (u.strikeAt === null) {
        if (!targets.length) { u.cooldown = 0; continue; }
        u.cooldown = def.every / (1 + (combo?.faster ?? 0) + furor(def, u));
        u.attackAt = this.time;
        u.strikeAt = this.time + windupOf(def);
        this.events.push({ type: 'attack', unit: u.id });
        continue;
      }
      u.strikeAt = null;
      u.swings = (u.swings ?? 0) + 1;
      this.events.push({ type: 'strike', unit: u.id, level: u.level, lane: u.lane, x: u.x });
      let boost = weatherBoost(this.weather, def.types) * (wide > 2 ? 2 : 1);
      if (clear) boost = Math.max(1, boost);
      if (!def.lurks && ((u.hidden && targets.length) || (combo?.crit && this.random() < combo.crit))) {
        boost *= u.hidden ? combo!.damage! : 2;
        u.hidden = false;
        this.events.push({ type: 'combo', combo: combo!.id, lane: u.lane, x: u.x });
      }
      if (crit && this.random() < crit) { boost *= 2; this.feat('double', u, u.lane, u.x); }
      if (now.storms) {
        const hit = this.shuffle([...targets]).slice(0, now.storms);
        for (const e of hit) this.strike(e, u, now, boost, true);
        this.feat('storm', u, u.lane, u.x, hit.map(({ lane, x }) => ({ lane, x })));
      } else if (now.shot) {
        this.shots.push({ key: this.nextKey++, id: now.shot, from: u.id, level: u.level, gear: u.gear, by: u.key, boost, lane: u.lane, x: u.x + 0.35, firedAt: this.time, crushed: now.rolls ? [] : undefined });
        for (const [dx, dy] of WAYS.slice(0, wide > 1 ? 7 : wide * 2)) {
          this.shots.push({ key: this.nextKey++, id: now.shot, from: u.id, level: u.level, gear: u.gear, by: u.key, boost, lane: u.lane, x: u.x + dx * 0.35, firedAt: this.time, vx: dx * SHOT_SPEED, vy: dy * SHOT_SPEED });
        }
      } else {
        if (targets.length) {
          if (now.lurks) this.feat('trap', u, u.lane, u.x);
          if (now.cleaves) this.feat('cleave', u, u.lane, u.x);
          else if (now.range > 9) this.feat('beam', u, u.lane, u.x);
        }
        // The nearest one that fits is gone in one bite.
        const meal = now.swallows && targets.filter((e) => this.fits(e, now.swallows!)).sort((a, b) => a.x - b.x)[0];
        if (meal) { meal.hp = 0; meal.burnt = true; this.feat('swallow', u, meal.lane, meal.x); }
        for (const e of targets) if (e !== meal) this.strike(e, u, now, boost, true);
      }
      if (now.quakes && targets.length) {
        const q = now.quakes;
        this.feat('quake', u, u.lane, u.x);
        for (const e of this.enemies) if (e.hp > 0 && Math.abs(e.lane - u.lane) <= 1 && Math.abs(e.x - u.x) <= q.reach) { e.hp -= q.damage * LEVEL_POWER[u.level]; e.hitAt = this.time; this.daze(e, q.stun); }
      }
    }
  }

  /** Every weapon worn strikes on its own. Guardians on their posts use theirs too, at half strength. */
  private stepArms(dt: number) {
    const cut = (by: number) => (f: Foe, n: number, arm: { gear: Gear }, main: boolean) => this.wound(f as Enemy, n, arm.gear, by, main);
    if (this.enemies.length) {
      const use = (me: Armed, share: number) => fire(me, this.time, 1, this.enemies, share, (b) => this.bolts.push({ ...b, key: this.nextKey++ }), cut(me.key), (a) => this.events.push({ type: 'arm', gear: a.gear, lane: me.lane, x: me.x, key: me.key }));
      for (const u of this.units) if (u.gear && u.hp > 0) use(u, 1);
      for (const g of this.guardians) if (g.gear && g.state === 'ready' && this.isOpen(g.lane)) { const me: Armed = { key: -1 - g.lane, lane: g.lane, x: g.x, level: 1, gear: g.gear, armAt: (g.armAt ??= {}) }; use(me, 0.5); }
    }
    this.bolts = this.bolts.filter((b) => flyBolt(b, dt, this.enemies, (f, n, main) => this.wound(f as Enemy, n, b.gear, b.by, main)));
  }
  private wound(e: Enemy, n: number, gear: Gear, by: number, main: boolean) {
    const bare = (e.bareUntil ?? 0) > this.time, plate = e.was || bare ? 0 : ENEMIES[e.id].plate ?? 0, blow = n * (bare ? 1.25 : 1), alive = e.hp > 0;
    e.hp -= Math.max(blow / 3, blow - plate);
    e.hitAt = this.time;
    const last = alive && e.hp <= 0, me = this.units.find((u) => u.key === by);
    if (me) { if (last) countBeaten(me, this.time); else if (main) warmUp(me, this.time, 0.02); }
    this.events.push({ type: 'arm-hit', gear, lane: e.lane, x: e.x, key: by, last, main });
  }

  private feat(feat: Feat, by: { id: BugId; level: number }, lane: number, x: number, hits?: { lane: number; x: number }[]) { this.events.push({ type: 'feat', feat, unit: by.id, level: by.level, lane, x, hits }); }
  /** Bosses, Alphas and everything in armor or with a lot of health. */
  private isHeavy(e: Enemy) { return isBoss(e.id) || e.build === 'alpha' || (!e.was && (ENEMIES[e.id].metal || ENEMIES[e.id].hp >= 400)); }
  private fits(e: Enemy, health: number) { return !isBoss(e.id) && e.build !== 'alpha' && (!!e.was || ENEMIES[e.id].hp <= health); }
  /** Stops an enemy where it is. Bosses shake it off sooner. */
  private daze(e: Enemy, seconds: number, ice = false) { this.hold(e, seconds * (isBoss(e.id) ? 0.25 : 1), ice); }
  /** A shorter stop never cuts a longer one short, nor thaws it. */
  private hold(e: Enemy, seconds: number, ice = false) {
    const until = this.time + seconds;
    if (until > (e.stunUntil ?? 0)) { e.stunUntil = until; e.frozen = ice; }
    e.biteAt = null;
  }
  /** Poison on the ground. A second puddle in the same spot only makes the first last. */
  private puddle(lane: number, x: number, pool: { rate: number; seconds: number }, by: { id: BugId; level: number }) {
    const rate = pool.rate * LEVEL_POWER[by.level], old = this.pools.find((p) => p.lane === lane && Math.abs(p.x - x) < 0.8);
    if (old) { old.until = this.time + pool.seconds; old.rate = Math.max(old.rate, rate); return; }
    this.pools.push({ key: this.nextKey++, lane, x, until: this.time + pool.seconds, rate });
    this.feat('pool', by, lane, x);
  }

  /** Calls a soldier whenever there is room for one, while a wave is on. */
  private stepQueen(u: Unit, def: BugDef, dt: number) {
    u.cooldown -= dt;
    if (u.strikeAt !== null) {
      if (this.time < u.strikeAt) return;
      u.strikeAt = null;
      const s = def.summons!, hp = Math.round(s.hp * LEVEL_POWER[u.level]);
      this.troops.push({ key: this.nextKey++, from: u.key, id: u.id, level: u.level, lane: u.lane, x: u.x + 0.4, hp, maxHp: hp, damage: s.damage * LEVEL_POWER[u.level], bornAt: this.time, attackAt: -9, strikeAt: null, hitAt: -9, marching: true });
      this.feat('soldier', u, u.lane, u.x + 0.4);
    } else if (u.cooldown <= 0 && this.phase === 'wave' && this.troops.filter((t) => t.from === u.key).length < def.summons!.most) {
      u.cooldown = def.every;
      u.attackAt = this.time;
      u.strikeAt = this.time + windupOf(def);
      this.events.push({ type: 'attack', unit: u.id });
    }
  }

  private stepTroops(dt: number) {
    for (const t of this.troops) {
      const foe = this.enemies.find((e) => e.lane === t.lane && e.hp > 0 && e.x > t.x - 0.3 && e.x - t.x <= REACH);
      // They keep a little apart, and never leave the lawn.
      t.marching = !foe && t.x < COLS - 0.6 && !this.troops.some((o) => o !== t && o.lane === t.lane && o.x > t.x && o.x - t.x < 0.5);
      if (t.marching) t.x += TROOP.speed * dt;
      if (t.strikeAt !== null && this.time >= t.strikeAt) {
        t.strikeAt = null;
        if (foe) {
          foe.hp -= t.damage * weatherBoost(this.weather, BUGS[t.id].types) * matchup(BUGS[t.id].types, this.defOf(foe).types);
          foe.hitAt = this.time;
          this.feat('soldier-hit', t, foe.lane, foe.x);
        }
      } else if (foe && t.strikeAt === null && this.time - t.attackAt >= TROOP.every) { t.attackAt = this.time; t.strikeAt = this.time + 0.25; }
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
      const amount = this.earn(def.makes!);
      this.events.push({ type: 'nectar-made', unit: u.id, level: u.level, lane: u.lane, x: u.x, amount });
      const combo = comboOf(u.id, this.weather);
      if (combo?.jumps) {
        const hit = this.enemies.filter((e) => e.lane === u.lane && e.hp > 0 && e.x > u.x && e.x <= COLS + 0.1).sort((a, b) => a.x - b.x).slice(0, combo.jumps);
        for (const e of hit) { e.hp -= combo.damage! * u.level * matchup(['electric'], this.defOf(e).types); e.hitAt = this.time; }
        if (hit.length) this.events.push({ type: 'combo', combo: combo.id, lane: u.lane, x: u.x, hits: hit.map((e) => e.x) });
      }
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
      if (s.vx !== undefined) { if (this.flyOn(s, dt)) live.push(s); continue; }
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
      const def = tuned(s.from, s.level, s.gear, this);
      if (def.pool) this.puddle(s.lane, target.x, def.pool, { id: s.from, level: s.level });
      const hits = def.splash
        ? this.enemies.filter((e) => e.lane === s.lane && e.hp > 0 && Math.abs(e.x - target!.x) <= def.splash!)
        : [target];
      for (const e of hits) this.strike(e, { id: s.from, level: s.level, key: s.by, gear: s.gear }, def, s.boost, e === target, s.id);
    }
    this.shots = live;
  }

  /** Moves a shot that crosses lanes. False once it has hit something or left the lawn. */
  private flyOn(s: Shot, dt: number) {
    s.x += s.vx! * dt;
    s.lane += s.vy! * dt;
    const target = this.enemies.find((e) => e.hp > 0 && Math.abs(e.lane - s.lane) < 0.4 && Math.abs(e.x - s.x) < 0.4);
    if (target) this.strike(target, { id: s.from, level: s.level, key: s.by, gear: s.gear }, tuned(s.from, s.level, s.gear, this), s.boost, true, s.id);
    return !target && s.x > -0.6 && s.x < COLS + 0.6 && s.lane > -0.6 && s.lane < LANES - 0.4;
  }

  /** Moves a boulder and hurts what it runs over. False once it has broken apart or left the lawn. */
  private rollOn(s: Shot, dt: number) {
    const def = fitted(s.from, s.level, s.gear);
    const from = s.x;
    s.x += ROLL_SPEED * dt;
    const under = this.enemies.filter((e) => e.lane === s.lane && e.hp > 0 && !s.crushed!.includes(e.key) && e.x >= from - 0.45 && e.x <= s.x + 0.25);
    for (const e of under.sort((a, b) => a.x - b.x)) {
      s.crushed!.push(e.key);
      this.strike(e, { id: s.from, level: s.level, key: s.by, gear: s.gear }, def, s.boost, true, s.id);
      if (s.crushed!.length >= def.rolls!) { this.events.push({ type: 'shatter', unit: s.from, level: s.level, lane: s.lane, x: s.x }); return false; }
    }
    return s.x < COLS + 0.8;
  }

  private stepGuardians(dt: number) {
    for (const g of this.guardians) {
      if (g.state !== 'charging') continue;
      g.x += GUARDIAN_SPEED * dt;
      for (const e of this.enemies) {
        if (e.lane !== g.lane || e.x > g.x + 0.6 || e.hp <= 0) continue;
        // A boss is too big to trample, but it is thrown back and badly hurt.
        if (isBoss(e.id)) { if (e.x < COLS - 2) { e.hp -= e.maxHp * 0.35 * (1 + chargeOf(g.gear).boss); e.x = COLS - 0.5; e.hitAt = this.time; e.biteAt = null; this.stopCharge(e); } } else e.hp = 0;
      }
      if (g.x > COLS + 1) {
        g.charges = (g.charges ?? 1) - 1;
        g.state = g.charges > 0 ? 'ready' : 'spent';
        if (g.charges > 0) g.x = GUARDIAN_HOME;
      }
    }
  }

  /** What a Guardian does besides trampling its lane. */
  private gift(g: Guardian) {
    const own = GUARDIANS[g.id], more = chargeOf(g.gear);
    this.give(g, own);
    this.give(g, more);
    if (more.blocks) for (const u of this.units) if (Math.abs(u.lane - g.lane) <= 1) u.blocked = (u.blocked ?? 0) - more.blocks;
  }
  private give(g: Guardian, d: { nectar?: number; mends?: number; damage?: number; stun?: number; slow?: number; push?: number; poison?: number; all?: boolean }) {
    if (d.nectar) this.earn(d.nectar);
    const near = (lane: number) => d.all || Math.abs(lane - g.lane) <= 1;
    if (d.mends) for (const u of this.units) if (near(u.lane)) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * d.mends);
    for (const e of this.enemies) {
      if (!near(e.lane) || e.lane === g.lane || e.hp <= 0) continue;
      if (d.damage) { e.hp -= d.damage; e.hitAt = this.time; }
      if (d.stun) this.hold(e, d.stun);
      if (d.slow) { e.slowUntil = this.time + d.slow; e.slowFactor = 0.4; }
      if (d.push) e.x = Math.min(COLS + 0.3, e.x + d.push * (isBoss(e.id) ? 0.3 : 1));
      if (d.poison) { e.poisonRate = Math.max(e.poisonUntil > this.time ? e.poisonRate : 0, d.poison); e.poisonUntil = this.time + 6; }
    }
  }

  private get alphaTier() { return this.wave < 8 ? 3 as const : this.wave < 14 ? 4 as const : 5 as const; }
  private spawn(id: EnemyId, lane: number, build?: Build, x = SPAWN_X) {
    const hp = Math.round(ENEMIES[id].hp * this.toughness(this.wave) * (build ? BUILDS[build].health : 1));
    this.enemies.push({
      key: this.nextKey++, id, build, gear: build === 'alpha' ? { weapon: `${isBoss(id) ? 'scythe' : (['cannon', 'dagger', 'lance', 'scythe'] as const)[lane % 4]}-${this.alphaTier}`, armor: `helmet-${this.alphaTier}` } : undefined, lane, x, hp, maxHp: hp, cooldown: 0.3, slowUntil: 0, slowFactor: 1, poisonUntil: 0, poisonRate: 0,
      bornAt: this.time, attackAt: -9, hitAt: -9, biting: false, biteAt: null, callAt: isBoss(id) ? this.time + 4 : undefined, chargeAt: ENEMIES[id].charges ? this.time + 9 : undefined,
    });
    if (isBoss(id)) this.events.push({ type: 'boss', enemy: id, lane });
    if (build === 'alpha') this.events.push({ type: 'alpha', enemy: id, lane });
  }

  private stepGraves() {
    if (!this.graves.some((g) => g.at <= this.time)) return;
    for (const g of this.graves) {
      if (g.at > this.time) continue;
      this.enemies.push({
        key: this.nextKey++, id: g.id, was: g.was, build: g.build, risen: true, lane: g.lane, x: g.x, hp: g.hp, maxHp: g.hp, cooldown: 0.3, slowUntil: 0, slowFactor: 1, poisonUntil: 0, poisonRate: 0,
        bornAt: this.time, attackAt: -9, hitAt: -9, biting: false, biteAt: null, stunUntil: this.time + ZOMBIES.climb,
      });
      this.events.push({ type: 'rise', lane: g.lane, x: g.x });
    }
    this.graves = this.graves.filter((g) => g.at > this.time);
  }

  private digIn(lane: number, x: number, id: EnemyId, hp: number, was?: Grave['was'], build?: Build) {
    this.graves.push({ key: this.nextKey++, lane, x: Math.max(0.6, Math.min(COLS - 0.2, x)), at: this.time + ZOMBIES.buried, id, hp: Math.round(hp), was, build });
    this.spawnTotal += 1;
  }

  private stepEnemies(dt: number) {
    const cold = this.units.flatMap((u) => { const c = CHILLS.has(u.id) && this.defNow(u).chills; return c ? [{ u, c }] : []; });
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (e.poisonUntil > this.time) {
        e.hp -= e.poisonRate * dt;
        if (e.hp <= 0) continue;
      }
      const def = this.defOf(e);
      if (e.shove) {
        this.stopCharge(e);
        const slide = Math.min(e.shove, GALE.speed * dt);
        e.x = Math.min(COLS + 0.3, e.x + slide);
        e.shove = e.x >= COLS + 0.3 ? 0 : e.shove - slide;
        continue;
      }
      if ((e.stunUntil ?? 0) > this.time) { this.stopCharge(e); e.biting = false; continue; }
      if (def.calls && this.time >= (e.callAt ?? Infinity) && e.x <= COLS + 0.1) {
        e.callAt = this.time + def.calls.every;
        this.events.push({ type: 'boss-call', lane: e.lane, x: e.x });
        const lanes = Array.from({ length: LANES }, (_, l) => l).filter((l) => this.isOpen(l) && l !== e.lane).sort((a, b) => Math.abs(a - e.lane) - Math.abs(b - e.lane));
        for (const l of lanes.slice(0, def.calls.many)) { this.spawn(def.calls.id, l); this.spawnTotal += 1; }
      }
      const mood = weatherBoost(this.weather, def.types);
      for (const { u, c } of cold) if (Math.abs(u.lane - e.lane) <= c.lanes && Math.abs(e.x - u.x) <= c.reach) { e.slowFactor = Math.min(c.factor, e.slowUntil > this.time ? e.slowFactor : 1); e.slowUntil = Math.max(e.slowUntil, this.time + 0.2); }
      const pace = (e.slowUntil > this.time ? e.slowFactor : 1) * (e.risen ? ZOMBIES.pace : 1) * (1 + (mood - 1) / 2);
      e.cooldown -= dt * pace;
      if (this.quarrel(e, def, mood, pace, dt)) continue;
      if (def.charges && this.stepCharge(e, def.charges, mood, pace, dt)) continue;
      const prey = e.x > COLS + 0.1 ? undefined : this.units.find((u) => u.lane === e.lane && u.hp > 0 && !u.hidden && e.x >= u.x - 0.2 && e.x - u.x <= REACH);
      const soldier = e.x > COLS + 0.1 ? undefined : this.troops.find((t) => t.lane === e.lane && t.hp > 0 && e.x >= t.x - 0.2 && e.x - t.x <= REACH && (!prey || t.x > prey.x));
      if (soldier) {
        e.biting = true;
        if (e.cooldown <= 0) { e.cooldown = def.every; e.attackAt = this.time; e.biteAt = this.time + ENEMY_WINDUP; }
        if (e.biteAt !== null && this.time >= e.biteAt) {
          e.biteAt = null;
          soldier.hp -= def.bite * this.fury(this.wave) * mood * matchup(def.types, BUGS[soldier.id].types);
          soldier.hitAt = this.time;
          if (soldier.hp <= 0) this.feat('soldier-death', soldier, soldier.lane, soldier.x);
        }
        continue;
      }
      if (prey && def.hops && !e.hopped && !this.unitAt(e.lane, prey.col - 1)) {
        // Over the first bug and on, unless another stands right behind it.
        e.hopped = true; e.hopAt = this.time; e.x = prey.x - 0.55; e.biting = false;
        this.events.push({ type: 'hop', lane: e.lane, x: prey.x });
        continue;
      }
      e.biting = !!prey;
      if (prey) {
        if (e.cooldown <= 0) {
          e.cooldown = def.every;
          e.attackAt = this.time;
          e.biteAt = this.time + ENEMY_WINDUP;
        }
        if (e.biteAt !== null && this.time >= e.biteAt) {
          e.biteAt = null;
          const armor = this.defNow(prey);
          if ((prey.blocked ?? 0) < (armor.blocks ?? 0)) {
            prey.blocked = (prey.blocked ?? 0) + 1;
            this.events.push({ type: 'blocked', lane: prey.lane, x: prey.x });
            continue;
          }
          const bite = (1 - (armor.guard ?? 0)) * def.bite * this.fury(this.wave) * mood * matchup(def.types, formOf(prey.id, prey.level).types);
          prey.hp -= bite;
          if (def.drains) e.hp = Math.min(e.maxHp, e.hp + bite * def.drains);
          if (armor.reflects) { e.hp -= bite * armor.reflects; e.hitAt = this.time; this.feat('reflect', prey, e.lane, e.x); }
          prey.hitAt = this.time;
          this.events.push({ type: 'enemy-bite', prey: prey.id, level: prey.level, lane: prey.lane, x: prey.x });
        }
        continue;
      }
      e.biteAt = null;
      e.x -= def.speed * pace * dt;
      const g = this.guardians[e.lane];
      if (e.x <= BREACH_X && g.state === 'ready') {
        g.state = 'charging';
        g.startedAt = this.time;
        this.events.push({ type: 'guardian', lane: e.lane, id: g.id });
        this.gift(g);
      } else if (e.x <= LOSE_X && g.state === 'spent') {
        this.phase = 'lost';
        this.events.push({ type: 'lost', lane: e.lane });
        return;
      }
    }
  }

  /** True while a boss lowers its head or storms down its lane. */
  private stepCharge(e: Enemy, c: NonNullable<EnemyDef['charges']>, mood: number, pace: number, dt: number) {
    if (e.ram) {
      const step = Math.min(e.ram.left, c.speed * Math.min(1, pace) * dt);
      e.x -= step;
      e.ram.left -= step;
      for (const t of this.troops) if (t.lane === e.lane && t.hp > 0 && Math.abs(t.x - e.x) <= 0.5) { t.hp = 0; this.feat('soldier-death', t, t.lane, t.x); }
      for (const u of this.units) {
        if (u.lane !== e.lane || u.hp <= 0 || e.ram.hit.includes(u.key) || Math.abs(u.x - e.x) > 0.5) continue;
        e.ram.hit.push(u.key);
        u.hp -= c.damage * (1 - (this.defNow(u).guard ?? 0)) * mood;
        u.hitAt = this.time;
        this.events.push({ type: 'charge-hit', prey: u.id, level: u.level, lane: u.lane, x: u.x });
        // Whoever is still standing has stopped it.
        if (u.hp > 0) { e.x = Math.max(e.x, u.x + 0.4); e.ram.left = 0; }
      }
      // It never storms right past a Guardian.
      if (e.ram.left <= 0 || e.x < 0.4) { e.ram = undefined; e.chargeAt = this.time + c.every; }
      return true;
    }
    if (e.windAt !== undefined) {
      e.biting = false;
      if (this.time >= e.windAt + c.windup) {
        e.windAt = undefined;
        e.ram = { left: c.reach, hit: [] };
        this.events.push({ type: 'charge', lane: e.lane, x: e.x });
      }
      return true;
    }
    // Only with room to run.
    if (this.time < (e.chargeAt ?? Infinity) || e.x > COLS || e.x < 1.5) return false;
    e.windAt = this.time;
    e.biteAt = null;
    this.events.push({ type: 'charge-ready', lane: e.lane, x: e.x });
    return true;
  }
  private stopCharge(e: Enemy) {
    if (e.windAt === undefined && !e.ram) return;
    e.windAt = e.ram = undefined;
    e.chargeAt = this.time + ENEMIES[e.id].charges!.every;
    this.events.push({ type: 'charge-stopped', lane: e.lane, x: e.x });
  }

  /** Mutineers hunt the nearest enemy in their lane, and those they reach bite back. True while this one is busy with that. */
  private quarrel(e: Enemy, def: EnemyDef, mood: number, pace: number, dt: number) {
    const mad = (e.mutinyUntil ?? 0) > this.time;
    if (!mad && !this.active.mutiny) { e.turned = false; return false; }
    let foe: Enemy | undefined;
    for (const o of this.enemies) {
      if (o === e || o.lane !== e.lane || o.hp <= 0 || o.x > COLS + 0.3) continue;
      if (!mad && (!((o.mutinyUntil ?? 0) > this.time) || Math.abs(o.x - e.x) > REACH)) continue;
      if (!foe || Math.abs(o.x - e.x) < Math.abs(foe.x - e.x)) foe = o;
    }
    if (!foe) {
      e.turned = false;
      if (!mad) return false;
      e.biting = false; // alone in its lane, a mutineer stands still
      return true;
    }
    e.turned = foe.x > e.x;
    const close = Math.abs(foe.x - e.x) <= REACH;
    e.biting = close;
    if (!close) { e.x += Math.sign(foe.x - e.x) * def.speed * 2 * pace * dt; return true; }
    if (e.cooldown <= 0) { e.cooldown = def.every; e.attackAt = this.time; e.biteAt = this.time + ENEMY_WINDUP; }
    if (e.biteAt !== null && this.time >= e.biteAt) {
      e.biteAt = null;
      foe.hp -= def.bite * this.fury(this.wave) * TRAITOR_BITE * mood;
      foe.hitAt = this.time;
      this.events.push({ type: 'traitor-bite', lane: foe.lane, x: foe.x, prey: foe.id });
    }
    return true;
  }

  private strike(e: Enemy, by: { id: BugId; level: number; key?: number; gear?: Worn }, def: BugDef, boost: number, main: boolean, shot?: ShotId) {
    const m = matchup(def.types, this.defOf(e).types);
    const bare = (e.bareUntil ?? 0) > this.time, still = (e.stunUntil ?? 0) > this.time || (e.slowUntil > this.time && e.slowFactor < 1);
    let blow = def.damage * boost * m * (bare ? 1.25 : 1);
    if (def.shatters && still) { blow *= 1 + def.shatters; this.feat('shatters', by, e.lane, e.x); }
    // Lit up by a glowing bug, it is easier to hit.
    let mark = 0;
    for (const u of this.units) { const a = GLOWS.has(u.id) ? this.defNow(u).aura : undefined; if (a?.mark && Math.abs(u.lane - e.lane) <= a.radius && Math.abs(u.x - e.x) <= a.radius + 0.5) mark = Math.max(mark, a.mark); }
    blow *= 1 + mark;
    const plate = e.was || bare ? 0 : ENEMIES[e.id].plate ?? 0;
    const alive = e.hp > 0, dealt = Math.min(Math.max(0, e.hp), Math.max(blow / 3, blow - plate));
    e.hp -= Math.max(blow / 3, blow - plate);
    e.hitAt = this.time;
    e.burnt = def.types.includes('volcanic');
    // Heavy enemies are harder to shove.
    if (def.push) e.x = Math.min(COLS + 0.3, e.x + def.push * (isBoss(e.id) ? 0.15 : this.defOf(e).metal ? 0.5 : 1));
    if (def.stun) { if (!((e.stunUntil ?? 0) > this.time)) this.feat('stun', by, e.lane, e.x); this.daze(e, def.stun, def.types.includes('snow')); }
    if (def.strips) { if (!bare) this.feat('strip', by, e.lane, e.x); e.bareUntil = this.time + def.strips; }
    if (def.blows && !this.isHeavy(e) && this.time >= (e.heldUntil ?? 0)) {
      e.shove = Math.max(e.shove ?? 0, def.blows);
      e.heldUntil = this.time + def.blows * 2;
      if (def.blows >= 1) this.feat('blow', by, e.lane, e.x);
    }
    if (def.leech) this.drink(by, dealt * def.leech);
    if (def.slow) { e.slowUntil = this.time + def.slow.seconds; e.slowFactor = def.slow.factor * (1 - (comboOf(by.id, this.weather)?.slow ?? 0)); }
    if (def.poison) { e.poisonUntil = this.time + def.poison.seconds; e.poisonRate = def.poison.perSecond * boost * m; }
    const last = alive && e.hp <= 0, me = by.gear && this.units.find((u) => u.key === by.key);
    if (me) { if (last) countBeaten(me, this.time); else if (main) warmUp(me, this.time, 0.03); }
    this.events.push({ type: 'hit', by: by.id, level: by.level, key: by.key, gear: by.gear, last, main, lane: e.lane, x: e.x, metal: this.defOf(e).metal, matchup: m, shot });
  }

  /** Half for the leech, half for the most hurt bug beside it. */
  private drink(by: { id: BugId; level: number; key?: number }, blood: number) {
    const me = this.units.find((u) => u.key === by.key);
    if (!me) return;
    me.hp = Math.min(me.maxHp, me.hp + blood / 2);
    const friend = this.units.filter((v) => v !== me && v.hp > 0 && v.hp < v.maxHp && Math.abs(v.lane - me.lane) <= 1 && Math.abs(v.col - me.col) <= 1).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (!friend) return;
    friend.hp = Math.min(friend.maxHp, friend.hp + blood / 2);
    this.feat('leech', me, friend.lane, friend.x);
  }

  /** The lawn turns our color where we are winning and the enemy's where we are losing. */
  private stepGround(dt: number) {
    this.ground.forEach((g, lane) => {
      let ours = 0, theirs = 0, nearest = COLS + 1;
      for (const u of this.units) if (u.lane === lane) ours += (u.spent * (0.3 + 0.7 * u.hp / u.maxHp));
      for (const e of this.enemies) if (e.lane === lane) { theirs += this.defOf(e).cost * 60 * (0.3 + 0.7 * e.hp / e.maxHp); nearest = Math.min(nearest, e.x); }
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
    if (this.troops.some((t) => t.hp <= 0)) this.troops = this.troops.filter((t) => t.hp > 0);
    if (this.enemies.some((e) => e.hp <= 0)) {
      for (const e of this.enemies) {
        if (e.hp > 0) continue;
        const trampled = this.guardians[e.lane].state === 'charging';
        const bounty = this.earn(this.defOf(e).bounty);
        this.kills += 1;
        this.events.push({ type: 'enemy-death', enemy: e.id, lane: e.lane, x: e.x, bounty, trampled, risen: e.risen, was: e.was, build: e.build });
        if (this.mode === 'zombie' && !e.risen && !trampled && !e.burnt && !isBoss(e.id) && !(e.mutinyUntil! > this.time) && this.random() < Math.min(ZOMBIES.most, ZOMBIES.chance + this.wave * ZOMBIES.more)) this.digIn(e.lane, e.x, e.id, e.maxHp * ZOMBIES.health, undefined, e.build);
      }
      this.enemies = this.enemies.filter((e) => e.hp > 0);
    }
    if (this.units.some((u) => u.hp <= 0)) {
      for (const u of this.units) if (u.hp <= 0) {
        this.events.push({ type: 'unit-death', unit: u.id, level: u.level, lane: u.lane, x: u.x, gear: u.gear, beaten: u.beaten });
        const pool = comboOf(u.id, this.weather);
        if (pool?.seconds) { this.pools.push({ key: this.nextKey++, lane: u.lane, x: u.x, until: this.time + pool.seconds, rate: pool.damage! * u.level }); this.events.push({ type: 'combo', combo: pool.id, lane: u.lane, x: u.x }); }
        const was = { id: u.id, level: u.level };
        if (this.mode === 'zombie' && this.phase === 'wave') this.digIn(u.lane, u.x, 'stag-beetle', turned(u.id, u.level).hp * this.toughness(this.wave), was);
      }
      this.units = this.units.filter((u) => u.hp > 0);
    }
  }

  /** Bosses always leave an item, better the later it is. Other waves do now and then. */
  private findGear() {
    if (this.lesson || this.level) return; // Levels give their own reward.
    const boss = this.wave % (this.mode === 'zombie' ? ZOMBIES.bossEvery : BOSS_EVERY) === 0;
    if (!boss && this.wave % FIND_EVERY) return;
    const tier = Math.min(4, 1 + Math.floor(this.wave / 12) + (boss ? 1 : 0));
    this.events.push({ type: 'gear-found', gear: `${GEAR_KINDS[Math.floor(this.random() * GEAR_KINDS.length)]}-${tier}` as Gear });
  }

  private endWave() {
    if (this.phase !== 'wave') return;
    this.events.push({ type: 'wave-clear', wave: this.wave });
    for (const u of this.units) u.blocked = 0;
    this.findGear();
    if (this.lastWave && this.wave >= this.lastWave) {
      this.phase = 'won';
      this.events.push({ type: 'won' });
      return;
    }
    const dark = this.night;
    this.phase = 'prep';
    this.rest = REST_BETWEEN_WAVES;
    if (this.night !== dark) this.events.push({ type: 'night', night: this.night });
    if (!this.lesson) { this.earnPower(); this.changeWeather(); this.gather(); }
  }

  /** The weather for the coming wave is known: some bugs hide in it, some store Nectar. */
  private gather() {
    for (const u of this.units) {
      const combo = comboOf(u.id, this.weather);
      u.hidden = combo?.id === 'ambush';
      if (combo?.nectar) this.events.push({ type: 'combo', combo: combo.id, lane: u.lane, x: u.x, amount: this.earn(combo.nectar * u.level) });
    }
  }

  /** Rolled as a wave ends, so there is time to prepare. Every weather comes up once before any repeats. */
  private changeWeather() {
    if (this.level) {
      const next = this.level.weather[this.wave % this.level.weather.length];
      if (next !== this.weather) this.events.push({ type: 'weather', weather: next });
      this.weather = next;
      return;
    }
    if (!this.forecast.length) this.forecast = this.shuffle(WEATHERS.filter((w) => w !== this.weather && (this.mode !== 'zombie' || w !== 'heatwave')));
    this.weather = this.forecast.pop()!;
    this.events.push({ type: 'weather', weather: this.weather });
  }

  /** Enemy health grows every wave, and faster past wave 12, so infinite mode always ends. */
  toughness(wave: number) {
    if (this.level) return this.level.strength * (1 + (wave - 1) * GROWTH.health);
    return 1 + (wave - 1) * GROWTH.health + Math.max(0, wave - CAMPAIGN_WAVES) * GROWTH.late;
  }
  /** They bite harder each wave too. */
  fury(wave: number) { return (this.level?.strength ?? 1) * (1 + Math.max(0, wave - 1) * GROWTH.bite); }

  private planWave(wave: number) {
    if (this.lesson) return this.sendOff(this.lesson.waves[wave - 1], 4);
    if (this.level) return this.levelWave(this.level.waves[wave - 1]);
    const every = this.mode === 'zombie' ? ZOMBIES.bossEvery : BOSS_EVERY;
    let budget = Math.round((2 + wave * 2 + wave * wave * 0.65) * (this.mode === 'zombie' ? ZOMBIES.budget : 1));
    const picks: EnemyId[] = [];
    const boss = wave % every ? undefined : BOSSES[(wave / every - 1) % BOSSES.length];
    // A boss replaces part of its wave.
    if (boss) budget = Math.round(Math.max(4, budget - ENEMIES[boss].cost));
    const pool = (Object.keys(ENEMIES) as EnemyId[]).filter((id) => ENEMIES[id].fromWave <= wave);
    while (budget > 0) {
      const options = pool.filter((id) => ENEMIES[id].cost <= budget);
      const id = options[Math.floor(this.random() * options.length)];
      picks.push(id);
      budget -= ENEMIES[id].cost;
    }
    // Bigger waves arrive faster: a wave takes about half a minute to walk on.
    const plan = this.sendOff(picks, Math.min(3.4, 32 / picks.length));
    // Some are huge, more of them in every second wave. Quick little ones join in pairs.
    const step = (from: number) => (wave < from ? 0 : 1 + ((wave - from) >> 1));
    for (let i = Math.min(step(ALPHAS_FROM), plan.length >> 1); i > 0; i--) {
      const plain = plan.filter((p) => !p.build && ENEMIES[p.id].cost > 1);
      if (plain.length) plain[Math.floor(this.random() * plain.length)].build = 'alpha';
    }
    const quick = pool.filter((id) => ENEMIES[id].speed > 0.4);
    for (let i = Math.min(step(RUNTS_FROM), 5); i > 0; i--) {
      const near = Math.floor(this.random() * plan.length), at = plan[near].at, id = quick[Math.floor(this.random() * quick.length)];
      plan.splice(near + 1, 0, { at: at + 0.3, id, lane: Math.floor(this.random() * LANES), build: 'runt' }, { at: at + 0.6, id, lane: Math.floor(this.random() * LANES), build: 'runt' });
    }
    plan.sort((a, b) => a.at - b.at);
    // It arrives when half of the others have.
    if (boss) plan.splice(plan.length >> 1, 0, { at: plan[plan.length >> 1].at, id: boss, lane: 1 + Math.floor(this.random() * 3) });
    return plan;
  }

  /** A level's own wave: mixed up, small ones together, the boss once half of the others have come. */
  private levelWave(groups: Group[]) {
    const plain = this.shuffle(groups.filter((g) => !isBoss(g.id)).flatMap((g) => Array.from({ length: g.many }, () => g)));
    const plan = this.sendOff(plain.map((g) => g.id), Math.min(3.8, 32 / plain.length));
    plan.forEach((p, i) => { p.build = plain[i].build; });
    for (const g of groups) if (isBoss(g.id)) plan.splice(plan.length >> 1, 0, { at: plan[plan.length >> 1].at, id: g.id, lane: 1 + Math.floor(this.random() * 3) });
    return plan;
  }

  private sendOff(picks: EnemyId[], gap: number): Battle['spawns'] {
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
