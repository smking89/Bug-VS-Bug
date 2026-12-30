// All balance numbers live here. Distances are in lawn cells, times in seconds.

export const LANES = 5;
export const COLS = 9;
export const CAMPAIGN_WAVES = 12;

export type UnitId =
  | 'rhino-beetle' | 'spitter' | 'ant-swarm' | 'web-weaver' | 'glow-scorpion' | 'thorn-cannon';
export type EnemyId = 'fly' | 'stag-beetle' | 'armored-rhino';
export type GuardianId = 'gold' | 'frost' | 'moss' | 'violet' | 'magma';
export type ShotId = 'spit' | 'web' | 'venom' | 'thorn';

export interface UnitDef {
  name: string;
  role: string;
  blurb: string;
  cost: number;
  recharge: number;
  hp: number;
  damage: number;
  every: number;
  range: number;
  /** Units without a shot bite everything inside their range. */
  shot?: ShotId;
  slow?: { factor: number; seconds: number };
  poison?: { perSecond: number; seconds: number };
  splash?: number;
}

export const UNITS: Record<UnitId, UnitDef> = {
  'rhino-beetle': {
    name: 'Rhino Beetle', role: 'Tank', blurb: 'Heavy armor. Blocks the lane and takes the hit.',
    cost: 50, recharge: 14, hp: 1900, damage: 18, every: 1.8, range: 0.9,
  },
  spitter: {
    name: 'Spitter', role: 'Shooter', blurb: 'Quick stinger shots down the whole lane.',
    cost: 75, recharge: 4, hp: 300, damage: 22, every: 1.3, range: 20, shot: 'spit',
  },
  'ant-swarm': {
    name: 'Ant Swarm', role: 'Brawler', blurb: 'Bites every enemy that comes close.',
    cost: 100, recharge: 6, hp: 650, damage: 26, every: 0.5, range: 1.25,
  },
  'web-weaver': {
    name: 'Web Weaver', role: 'Control', blurb: 'Sticky shots slow enemies to half speed.',
    cost: 125, recharge: 7, hp: 320, damage: 20, every: 1.5, range: 20, shot: 'web',
    slow: { factor: 0.5, seconds: 2.5 },
  },
  'glow-scorpion': {
    name: 'Glow Scorpion', role: 'Poison', blurb: 'Venom keeps burning after it lands. Range: 5 tiles.',
    cost: 150, recharge: 8, hp: 420, damage: 25, every: 2, range: 5, shot: 'venom',
    poison: { perSecond: 24, seconds: 4 },
  },
  'thorn-cannon': {
    name: 'Thorn Cannon', role: 'Artillery', blurb: 'Bursting thorns hurt whole groups.',
    cost: 200, recharge: 12, hp: 380, damage: 60, every: 2.4, range: 20, shot: 'thorn', splash: 1.1,
  },
};
export const UNIT_ORDER = Object.keys(UNITS) as UnitId[];

export interface EnemyDef {
  name: string; hp: number; speed: number; bite: number; every: number;
  bounty: number; cost: number; fromWave: number; metal: boolean;
}
export const ENEMIES: Record<EnemyId, EnemyDef> = {
  fly: { name: 'Fly', hp: 130, speed: 0.4, bite: 40, every: 0.8, bounty: 5, cost: 1, fromWave: 1, metal: false },
  'stag-beetle': { name: 'Stag Beetle', hp: 420, speed: 0.26, bite: 70, every: 1, bounty: 10, cost: 3, fromWave: 3, metal: false },
  'armored-rhino': { name: 'Armored Rhino', hp: 1150, speed: 0.18, bite: 130, every: 1.3, bounty: 25, cost: 7, fromWave: 6, metal: true },
};

/** One Apex Guardian per lane, top to bottom. */
export const GUARDIANS: GuardianId[] = ['gold', 'frost', 'moss', 'violet', 'magma'];

export const NECTAR = { start: 225, perTick: 25, tickEvery: 5.5, max: 9990 };
export const REST_BETWEEN_WAVES = 12;
export const REFUND = 0.5;
export const SHOT_SPEED = 7;
export const GUARDIAN_SPEED = 7;
