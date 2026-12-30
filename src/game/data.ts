import type { Habitat } from './types';

// All balance numbers live here. Distances are in lawn cells, times in seconds.

export const LANES = 5;
export const COLS = 9;
export const CAMPAIGN_WAVES = 12;

export type UnitId =
  | 'nectar-firefly' | 'rhino-beetle' | 'spitter' | 'ant-swarm' | 'web-weaver' | 'glow-scorpion' | 'thorn-cannon';
export type HybridId =
  | 'scorpwasp' | 'voltwasp' | 'crystal-scorpion' | 'spider-commander' | 'steel-centistag'
  | 'magmafrost-beetle' | 'dragon-emperor' | 'venom-tanker' | 'twin-bombard';
export type BugId = UnitId | HybridId;
export type EnemyId = 'fly' | 'crimson-hornet' | 'stag-beetle' | 'shield-termite' | 'black-widow' | 'armored-rhino';
export type GuardianId = 'gold' | 'frost' | 'moss' | 'violet' | 'magma';
export type ShotId = 'spit' | 'web' | 'venom' | 'thorn' | 'ice' | 'lightning';

export interface BugDef {
  name: string;
  types: Habitat[];
  role: string;
  blurb: string;
  hp: number;
  damage: number;
  every: number;
  range: number;
  /** Units without a shot bite everything inside their range. */
  shot?: ShotId;
  slow?: { factor: number; seconds: number };
  poison?: { perSecond: number; seconds: number };
  splash?: number;
  /** Seconds from starting an attack to the strike landing, when it isn't the usual. */
  windup?: number;
  /** Share of full health healed per second. */
  regen?: number;
  /** Nectar it makes each time, instead of attacking. */
  makes?: number;
  /** Share of full health per second it heals bugs on the tiles around it. */
  mends?: number;
}
export interface UnitDef extends BugDef { cost: number; recharge: number }

export const UNITS: Record<UnitId, UnitDef> = {
  'nectar-firefly': {
    name: 'Nectar Firefly', types: ['grassland'], role: 'Nectar maker', blurb: 'Makes Nectar while the battle runs. Keep it safe at the back.',
    cost: 50, recharge: 7, hp: 280, damage: 0, every: 7, range: 0, makes: 25, windup: 0.208,
  },
  'rhino-beetle': {
    name: 'Rhino Beetle', types: ['metal'], role: 'Tank', blurb: 'Heavy armor. Blocks the lane and takes the hit.',
    cost: 50, recharge: 14, hp: 1900, damage: 18, every: 1.8, range: 0.9,
  },
  spitter: {
    name: 'Spitter', types: ['volcanic'], role: 'Shooter', blurb: 'Quick stinger shots down the whole lane.',
    cost: 75, recharge: 4, hp: 300, damage: 22, every: 1.3, range: 20, shot: 'spit',
  },
  'ant-swarm': {
    name: 'Ant Swarm', types: ['earth'], role: 'Brawler', blurb: 'Bites every enemy that comes close.',
    cost: 100, recharge: 6, hp: 650, damage: 26, every: 0.5, range: 1.25,
  },
  'web-weaver': {
    name: 'Web Weaver', types: ['forest'], role: 'Control', blurb: 'Sticky shots slow enemies to half speed.',
    cost: 125, recharge: 7, hp: 320, damage: 20, every: 1.5, range: 20, shot: 'web',
    slow: { factor: 0.5, seconds: 2.5 },
  },
  'glow-scorpion': {
    name: 'Glow Scorpion', types: ['toxic', 'desert'], role: 'Poison', blurb: 'Venom keeps burning after it lands. Range: 5 tiles.',
    cost: 150, recharge: 8, hp: 420, damage: 25, every: 2, range: 5, shot: 'venom', windup: 0.208,
    poison: { perSecond: 24, seconds: 4 },
  },
  'thorn-cannon': {
    name: 'Thorn Cannon', types: ['grassland'], role: 'Artillery', blurb: 'Bursting thorns hurt whole groups.',
    cost: 200, recharge: 12, hp: 380, damage: 60, every: 2.4, range: 20, shot: 'thorn', splash: 1.1,
  },
};
export const UNIT_ORDER = Object.keys(UNITS) as UnitId[];

/** Hybrids can't be bought, only merged. The parents are in RECIPES. */
export const HYBRIDS: Record<HybridId, BugDef> = {
  scorpwasp: {
    name: 'Scorpwasp', types: ['volcanic', 'toxic'], role: 'Hybrid shooter', blurb: 'Rapid burning venom down the whole lane.',
    hp: 900, damage: 44, every: 1.1, range: 20, shot: 'venom', windup: 0.29, poison: { perSecond: 34, seconds: 4 },
  },
  voltwasp: {
    name: 'Voltwasp', types: ['electric', 'wind'], role: 'Hybrid shooter', blurb: 'Lightning that jumps to nearby enemies and slows them.',
    hp: 800, damage: 46, every: 1, range: 20, shot: 'lightning', splash: 0.8, slow: { factor: 0.6, seconds: 1.5 },
  },
  'crystal-scorpion': {
    name: 'Crystal Scorpion', types: ['snow', 'toxic'], role: 'Hybrid control', blurb: 'Freezing shards that slow and poison.',
    hp: 950, damage: 60, every: 1.4, range: 20, shot: 'ice', slow: { factor: 0.4, seconds: 3 }, poison: { perSecond: 30, seconds: 3 },
  },
  'spider-commander': {
    name: 'Spider Commander', types: ['earth', 'forest'], role: 'Hybrid brawler', blurb: 'Spears everything within two tiles and slows it.',
    hp: 1500, damage: 48, every: 0.5, range: 2.1, slow: { factor: 0.6, seconds: 1 },
  },
  'steel-centistag': {
    name: 'Steel Centistag', types: ['metal', 'earth'], role: 'Hybrid tank', blurb: 'A wall with jaws. Holds the lane and bites back.',
    hp: 3800, damage: 60, every: 0.8, range: 1.3,
  },
  'magmafrost-beetle': {
    name: 'Magmafrost Beetle', types: ['volcanic', 'snow'], role: 'Hybrid tank', blurb: 'Fire and ice. Enemies that touch it slow down and burn.',
    hp: 3400, damage: 45, every: 1.1, range: 1.3, slow: { factor: 0.5, seconds: 2 }, poison: { perSecond: 30, seconds: 3 },
  },
  'dragon-emperor': {
    name: 'Dragon Emperor', types: ['toxic', 'metal'], role: 'Hybrid tank', blurb: 'Huge armor, and toxic flame up to three tiles away.',
    hp: 3200, damage: 70, every: 1.5, range: 3, poison: { perSecond: 35, seconds: 3 },
  },
  'venom-tanker': {
    name: 'Venom Tanker', types: ['toxic', 'swamp'], role: 'Hybrid artillery', blurb: 'Bursting venom that soaks whole groups.',
    hp: 950, damage: 100, every: 1.9, range: 20, shot: 'venom', windup: 0.29, splash: 1.2, poison: { perSecond: 40, seconds: 4 },
  },
  'twin-bombard': {
    name: 'Twin Bombard', types: ['metal', 'volcanic'], role: 'Hybrid artillery', blurb: 'Armored cannons with a wide blast.',
    hp: 2300, damage: 110, every: 1.9, range: 20, shot: 'thorn', splash: 1.4,
  },
};
export const BUGS: Record<BugId, BugDef> = { ...UNITS, ...HYBRIDS };
export const isHybrid = (id: BugId): id is HybridId => id in HYBRIDS;

export const RECIPES: [UnitId, UnitId, HybridId][] = [
  ['spitter', 'glow-scorpion', 'scorpwasp'],
  ['spitter', 'web-weaver', 'voltwasp'],
  ['web-weaver', 'glow-scorpion', 'crystal-scorpion'],
  ['web-weaver', 'ant-swarm', 'spider-commander'],
  ['rhino-beetle', 'ant-swarm', 'steel-centistag'],
  ['rhino-beetle', 'web-weaver', 'magmafrost-beetle'],
  ['rhino-beetle', 'glow-scorpion', 'dragon-emperor'],
  ['thorn-cannon', 'glow-scorpion', 'venom-tanker'],
  ['thorn-cannon', 'rhino-beetle', 'twin-bombard'],
];

/** Two of the same bug at the same stage evolve. Shop bugs have three stages, hybrids two. */
export const LEVEL_POWER = [0, 1, 2.3, 5.2];
export const maxStage = (id: BugId) => (isHybrid(id) ? 2 : 3);

export const EVOLUTIONS: Record<UnitId, { names: [string, string]; ability: string; gains: Partial<BugDef>; second?: Partial<BugDef> }> = {
  // Each stage makes more at a time, and the lower ones work faster. Two merged always earn a little more than two apart.
  'nectar-firefly': {
    names: ['Honey Lantern', 'Queen of Light'], ability: 'A flood of Nectar, and it heals the bugs around it.',
    second: { makes: 65, every: 9 }, gains: { makes: 160, every: 11, mends: 0.03 },
  },
  'rhino-beetle': { names: ['Horned Juggernaut', 'Titan Rhino'], ability: 'Heals its own armor over time.', gains: { regen: 0.025 } },
  spitter: { names: ['Flamejet Wasp', 'Inferno Hornet'], ability: 'Stingers explode on impact.', gains: { splash: 0.8 } },
  'ant-swarm': { names: ['Ant Warband', 'Ant Empire'], ability: 'Long spears reach two tiles.', gains: { range: 2.2 } },
  'web-weaver': { names: ['Silk Stalker', 'Web Overlord'], ability: 'Webs nearly freeze enemies.', gains: { slow: { factor: 0.15, seconds: 2.5 } } },
  'glow-scorpion': { names: ['Venomtail', 'Plague Scorpion'], ability: 'Venom bursts over a group.', gains: { splash: 1 } },
  'thorn-cannon': { names: ['Bramble Mortar', 'Thorn Dreadnought'], ability: 'A huge blast that also slows.', gains: { splash: 1.9, slow: { factor: 0.6, seconds: 1.5 } } },
};

const forms: Record<string, BugDef> = {};
/** Everything about a bug at one stage: its name, health, damage and any ability it gained. */
export function formOf(id: BugId, stage: number): BugDef {
  return (forms[`${id}${stage}`] ??= (() => {
    const base = BUGS[id];
    const power = LEVEL_POWER[stage];
    const grown: BugDef = {
      ...base, hp: Math.round(base.hp * power), damage: base.damage * power,
      poison: base.poison && { ...base.poison, perSecond: base.poison.perSecond * power },
    };
    if (stage === 1) return grown;
    if (isHybrid(id)) return { ...grown, name: `Elder ${base.name}` };
    const evo = EVOLUTIONS[id];
    grown.name = evo.names[stage - 2];
    return stage === 3 ? { ...grown, blurb: evo.ability, ...evo.gains } : { ...grown, ...evo.second };
  })());
}

export const AUTO_MERGE = { seconds: 10, every: 0.7, start: 1, earnedEvery: 3 };

export interface EnemyDef {
  name: string; types: Habitat[]; hp: number; speed: number; bite: number; every: number;
  bounty: number; cost: number; fromWave: number; metal: boolean;
}
export const ENEMIES: Record<EnemyId, EnemyDef> = {
  fly: { name: 'Fly', types: ['swamp'], hp: 130, speed: 0.4, bite: 40, every: 0.8, bounty: 5, cost: 1, fromWave: 1, metal: false },
  'crimson-hornet': { name: 'Crimson Hornet', types: ['volcanic'], hp: 200, speed: 0.55, bite: 45, every: 0.7, bounty: 8, cost: 2, fromWave: 3, metal: false },
  'stag-beetle': { name: 'Stag Beetle', types: ['forest'], hp: 420, speed: 0.26, bite: 70, every: 1, bounty: 10, cost: 3, fromWave: 2, metal: false },
  'black-widow': { name: 'Black Widow', types: ['toxic'], hp: 480, speed: 0.32, bite: 90, every: 1, bounty: 14, cost: 4, fromWave: 5, metal: false },
  'shield-termite': { name: 'Shield Termite', types: ['earth'], hp: 760, speed: 0.22, bite: 60, every: 1, bounty: 16, cost: 5, fromWave: 4, metal: true },
  'armored-rhino': { name: 'Armored Rhino', types: ['metal'], hp: 1150, speed: 0.18, bite: 130, every: 1.3, bounty: 25, cost: 7, fromWave: 6, metal: true },
};

/** One Apex Guardian per lane, top to bottom. */
export const GUARDIANS: GuardianId[] = ['gold', 'frost', 'moss', 'violet', 'magma'];

export const NECTAR = { start: 225, perTick: 25, tickEvery: 5.5, max: 9990 };
export const REST_BETWEEN_WAVES = 12;
export const REFUND = 0.5;
export const SHOT_SPEED = 7;
/** Seconds between a bug starting its attack and the strike landing. Matches the attack animations. */
export const WINDUP = 0.22;
export const ENEMY_WINDUP = 0.21;
export const windupOf = (def: BugDef) => Math.min(def.windup ?? WINDUP, def.every / 2);
export const GUARDIAN_SPEED = 7;
