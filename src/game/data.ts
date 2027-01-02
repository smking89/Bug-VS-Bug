import list from '../data/bugs.json';
import { UNPAINTED } from '../painted.generated';
import type { Habitat, Weather } from './types';

// All balance numbers live here. Distances are in lawn cells, times in seconds.

export const LANES = 5;
export const COLS = 9;
export const CAMPAIGN_WAVES = 12;
/** Waves of day, then as many of night. */
export const NIGHT_EVERY = 3;

export type UnitId =
  | 'nectar-firefly' | 'rhino-beetle' | 'spitter' | 'ant-swarm' | 'web-weaver' | 'glow-scorpion' | 'thorn-cannon'
  | 'digger-cricket' | 'needle-mosquito' | 'toxic-caterpillar' | 'ladybug-medic' | 'leaf-archer' | 'boulder-dung' | 'tide-strider'
  | 'bombardier' | 'stick-sniper' | 'gale-cicada' | 'frost-moth' | 'volt-dragonfly' | 'dune-antlion' | 'blade-centipede'
  | 'steel-stag' | 'magma-beetle' | 'blade-mantis'
  | 'glow-grub' | 'pebble-pillbug' | 'dewdrop-aphid' | 'cinder-flea' | 'leafhopper-scout' | 'mirage-scarab' | 'blight-roach' 
  | 'lantern-beetle' | 'frostbite-weevil' | 'static-cricket' | 'trapdoor-spider' | 'solstice-cicada' | 'mire-leech' | 'whirlwind-lacewing' 
  | 'permafrost-earwig' | 'eclipse-moth' | 'sunburst-wasp' | 'acid-bombardier' | 'glacier-mammoth' | 'storm-termite-queen'
  | 'dunehood-cobra' | 'mirejaw' | 'bristleback-tarantula' | 'dewdart-frog' | 'thunderclub-shrimp'
  | 'jadehorn' | 'emberfang';
export type HybridId =
  | 'scorpwasp' | 'voltwasp' | 'crystal-scorpion' | 'spider-commander' | 'steel-centistag'
  | 'magmafrost-beetle' | 'dragon-emperor' | 'venom-tanker' | 'twin-bombard' | 'rhinomantis' | 'radiant-moth' | 'celestial-empress'
  | 'mantis-sovereign' | 'solaris-monarch' | 'cataclysm-worm' | 'tempest-archon' | 'crystalline-behemoth';
export type BugId = UnitId | HybridId;
export type EnemyId = 'fly' | 'crimson-hornet' | 'stag-beetle' | 'shield-termite' | 'black-widow' | 'armored-rhino'
  | 'spring-flea' | 'spike-locust' | 'tin-roach' | 'blood-tick' | 'gnat' | 'mite' | 'skater' | 'boss-hornet-queen' | 'boss-tyrant' | 'boss-goliath-stag';
export type GuardianId = 'gold' | 'frost' | 'moss' | 'violet' | 'magma' | 'steel' | 'gale' | 'tide' | 'venom' | 'dune' | 'crimson' | 'glacier' | 'storm' | 'diamond';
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
  /** The shot rolls along the ground through this many enemies before it breaks. */
  rolls?: number;
  /** Seconds from starting an attack to the strike landing, when it isn't the usual. */
  windup?: number;
  /** Share of full health healed per second. */
  regen?: number;
  /** Nectar it makes each time, instead of attacking. */
  makes?: number;
  /** Tiles that a hit shoves an enemy back. */
  push?: number;
  /** Share of full health per second it heals bugs on the tiles around it. */
  mends?: number;
  /** For bugs without a card yet: how rare it is, and whose pictures and sounds it borrows until it is painted. */
  rarity?: string; standIn?: BugId;
  /** Hybrids: the name of the second form, when it has one of its own. */
  elder?: string;
  /** What is different at night, by day or in some weathers. `power`, `makes` and `faster` multiply, `set` replaces. */
  when?: When[];
  /** Share of every bite its shell takes, and the share it gives back to the biter. */
  guard?: number; reflects?: number;
  /** Seconds a hit stops an enemy, bosses a quarter as long. Also ends a charge. */
  stun?: number;
  /** Tiles that a hit blows light enemies back. */
  blows?: number;
  /** Hurt below this share of its health, it attacks so much faster. */
  rage?: { below: number; faster: number };
  /** No weather weakens it. */
  steady?: boolean;
  /** Its shots leave a puddle: damage per second, for so long. */
  pool?: { rate: number; seconds: number };
  /** For the bugs, or against the enemies, this close: faster attacks, double hits, no harm from fog, more damage taken. */
  aura?: { radius: number; faster?: number; crit?: number; clears?: boolean; mark?: number };
  /** Hides from everyone until a heavy enemy steps on its tile. */
  lurks?: boolean;
  /** Seconds a hit takes an enemy's armor away, with 25% more damage. */
  strips?: number;
  /** Share of its damage it drinks: half for itself, half for the most hurt bug beside it. */
  leech?: number;
  /** Extra damage, as a share, to slowed and frozen enemies. */
  shatters?: number;
  /** Slows enemies around it. */
  chills?: { lanes: number; reach: number; factor: number };
  /** Sends soldiers up its lane, at most so many at a time. */
  summons?: { hp: number; damage: number; most: number };
  /** Lanes beside its own that its strikes also reach. */
  cleaves?: number;
  /** Every second attack is this one instead. */
  turns?: Partial<BugDef>;
  /** Eats an enemy whole if its kind has no more health than this. */
  swallows?: number;
  /** Each strike also shakes the ground around. */
  quakes?: { damage: number; reach: number; stun: number };
  /** Strikes this many enemies anywhere instead of shooting. */
  storms?: number;
}
export interface When { weather?: Weather[]; night?: boolean; note: string; power?: number; makes?: number; faster?: number; set?: Partial<BugDef> }
export interface UnitDef extends BugDef { cost: number; recharge: number }

/** Every bug's numbers and words are in src/data/bugs.json. */
export const UNITS = list.units as unknown as Record<UnitId, UnitDef>;
export const UNIT_ORDER = Object.keys(UNITS) as UnitId[];
/** Not painted yet: they play in the test tools with borrowed pictures, and stay out of players' hands. */
export const isComing = (id: string) => UNPAINTED.includes(id);
export const TEAM_SIZE = 6;
export const STARTER_TEAM: UnitId[] = ['nectar-firefly', 'rhino-beetle', 'spitter', 'web-weaver', 'glow-scorpion', 'thorn-cannon'];

/** Hybrids can't be bought, only merged. The parents are in RECIPES. */
export const HYBRIDS = list.hybrids as unknown as Record<HybridId, BugDef>;
export const BUGS: Record<BugId, BugDef> = { ...UNITS, ...HYBRIDS };
export const isHybrid = (id: BugId): id is HybridId => id in HYBRIDS;

export const RECIPES = list.recipes as [UnitId, UnitId, HybridId][];

/** Two of the same bug at the same stage evolve. Shop bugs have three stages, hybrids two. */
export const LEVEL_POWER = [0, 1, 2.3, 5.2];
export const maxStage = (id: BugId) => (isHybrid(id) ? 2 : 3);

export const EVOLUTIONS = list.evolutions as unknown as Record<UnitId, { names: [string, string]; ability: string; gains: Partial<BugDef>; second?: Partial<BugDef> }>;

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
    if (isHybrid(id)) return { ...grown, name: base.elder ?? `Elder ${base.name}` };
    const evo = EVOLUTIONS[id];
    grown.name = evo.names[stage - 2];
    return stage === 3 ? { ...grown, blurb: evo.ability, ...evo.gains } : { ...grown, ...evo.second };
  })());
}

export type PowerId = 'auto-merge' | 'all-directions' | 'earthquake' | 'mutiny' | 'nectar-rush' | 'shockwave' | 'nuke' | 'wizard';
export interface Power { id: PowerId; tier: 1 | 2 | 3; /** Mixed with a second kind: does both at once. */ with?: PowerId; /** From the shop: kept after the battle if it wasn't used. */ bought?: boolean }
/** Seconds of effect and what each of the three tiers does. Two of the same power and tier merge into the next tier. */
export const POWERS: Record<PowerId, { name: string; seconds: [number, number, number]; blurb: [string, string, string] }> = {
  'auto-merge': { name: 'Auto-Merge', seconds: [10, 14, 18], blurb: ['Matching bugs in the same lane merge by themselves.', 'Matching bugs merge, even across lanes.', 'Matching bugs merge across lanes, and twice as fast.'] },
  'all-directions': { name: 'All Directions', seconds: [8, 11, 15], blurb: ['Shooters fire three ways, into the lanes beside them too.', 'Shooters fire in all eight directions.', 'Eight directions, and every hit does double damage.'] },
  earthquake: { name: 'Earthquake', seconds: [2, 3, 4], blurb: ['Shakes every enemy for 120 damage and stuns them.', 'Shakes every enemy for 300 damage and stuns them longer.', 'Tears the lawn open: 700 damage to every enemy.'] },
  mutiny: { name: 'Mutiny', seconds: [8, 10, 12], blurb: ['The three closest enemies turn on their own side.', 'Half of the enemies turn on their own side.', 'Every enemy fights the others.'] },
  'nectar-rush': { name: 'Nectar Rush', seconds: [10, 15, 20], blurb: ['All Nectar counts double.', 'All Nectar counts three times.', 'All Nectar counts four times.'] },
  shockwave: { name: 'Gale Force', seconds: [0, 0, 5], blurb: ['Blows the lane in most danger two tiles back.', 'Blows every enemy two tiles back.', 'Blows every enemy four tiles back and slows them.'] },
  nuke: { name: 'Nuke', seconds: [0, 0, 0], blurb: ['Wipes out every bug, yours too. Half their Nectar comes back. Once per battle.', '', ''] },
  wizard: { name: 'Grand Wizard', seconds: [0, 0, 0], blurb: ['Flies down, slams his staff and destroys every enemy, bosses too. Your bugs are safe. Once per battle.', '', ''] },
};
export const POWER_IDS = Object.keys(POWERS) as PowerId[];
/** These have no tiers, mix with nothing and work once a battle. */
export const isSolo = (id: PowerId) => id === 'nuke' || id === 'wizard';
/** The ones handed out after a wave. A nuke is only won from a boss, or bought. The wizard is only ever won. */
export const POWER_GIFTS = POWER_IDS.filter((id) => !isSolo(id));
/** Whether two of these become a better one. */
export const canMergePower = (p: Power) => !isSolo(p.id) && p.tier < 3;
export const kindsOf = (p: Power): PowerId[] => (p.with ? [p.id, p.with] : [p.id]);
const sameKinds = (a: Power, b: Power) => kindsOf(a).sort().join() === kindsOf(b).sort().join();
/** Two alike become the next tier. Two different ones of one tier become a single one that does both. */
export function mergedPower(a: Power, b: Power): Power | null {
  if (a.tier !== b.tier || isSolo(a.id) || isSolo(b.id)) return null;
  const bought = a.bought || b.bought ? { bought: true } : null;
  if (sameKinds(a, b)) return canMergePower(b) ? { ...b, tier: (b.tier + 1) as Power['tier'], ...bought } : null;
  return a.with || b.with ? null : { id: b.id, tier: b.tier, with: a.id, ...bought };
}
export const isTwin = (a: Power, b: Power) => a.tier === b.tier && sameKinds(a, b) && canMergePower(a);
/** "Earthquake II + Mutiny II" */
export const powerName = (p: Power) => (isSolo(p.id) ? POWERS[p.id].name : `${kindsOf(p).map((id) => POWERS[id].name).join(' + ')} ${['I', 'II', 'III'][p.tier - 1]}`);
/** Tiles a gale pushes, by tier; bosses go half as far. How fast they slide, in tiles per second. */
export const GALE = { push: [2, 2, 4], speed: 7, slow: 0.5 };
/** Seconds a nuke falls, and the share of its health a boss loses. */
export const NUKE = { falls: 1.3, boss: 0.5 };
/** The wizard: seconds until the staff lands, and how rarely he is won, after a boss and after any other wave from the fifth on.
 * `painted` turns true with his pictures; until then he is never won. */
export const WIZARD = { lands: 2.2, afterBoss: 0.08, afterWave: 0.01, fromWave: 5, painted: false };
export const POWER_SLOTS = 5;
export const QUAKE_DAMAGE = [120, 300, 700];
/** Nectar given for a power that finds no free slot. */
export const POWER_FULL = 50;
export const AUTO_MERGE_EVERY = 0.7;

export interface EnemyDef {
  name: string; types: Habitat[]; hp: number; speed: number; bite: number; every: number;
  bounty: number; cost: number; fromWave: number; metal: boolean;
  /** Hops over the first bug in its way. */
  hops?: boolean;
  /** Share of its bite it gets back as health. */
  drains?: number;
  /** Bosses come alone, at the end of a wave, and call others of this kind to them. */
  calls?: { id: EnemyId; every: number; many: number };
  /** Taken off every blow, so many weak hits do little. At least a third of a blow always counts. */
  plate?: number;
  /** Lowers its head for `windup` seconds, then storms down its lane for `reach` tiles, hitting every bug in the way. A push or a stun stops it. */
  charges?: { every: number; windup: number; speed: number; reach: number; damage: number };
}
export const isBoss = (id: EnemyId) => !!ENEMIES[id].calls;
export const ENEMIES: Record<EnemyId, EnemyDef> = {
  fly: { name: 'Fly', types: ['swamp'], hp: 130, speed: 0.46, bite: 40, every: 0.8, bounty: 5, cost: 1, fromWave: 1, metal: false },
  'crimson-hornet': { name: 'Crimson Hornet', types: ['volcanic'], hp: 200, speed: 0.62, bite: 45, every: 0.7, bounty: 8, cost: 2, fromWave: 3, metal: false },
  'stag-beetle': { name: 'Stag Beetle', types: ['forest'], hp: 420, speed: 0.24, bite: 70, every: 1, bounty: 10, cost: 3, fromWave: 2, metal: false },
  'black-widow': { name: 'Black Widow', types: ['toxic'], hp: 480, speed: 0.32, bite: 90, every: 1, bounty: 14, cost: 4, fromWave: 5, metal: false },
  'shield-termite': { name: 'Shield Termite', types: ['earth'], hp: 760, speed: 0.19, bite: 60, every: 1, bounty: 16, cost: 5, fromWave: 4, metal: true },
  'armored-rhino': { name: 'Armored Rhino', types: ['metal'], hp: 1150, speed: 0.15, bite: 130, every: 1.3, bounty: 25, cost: 7, fromWave: 6, metal: true },
  'spring-flea': { name: 'Spring Flea', types: ['swamp', 'earth'], hp: 190, speed: 0.5, bite: 50, every: 0.8, bounty: 10, cost: 3, fromWave: 5, metal: false, hops: true },
  'spike-locust': { name: 'Spike Locust', types: ['desert'], hp: 300, speed: 0.64, bite: 55, every: 0.7, bounty: 14, cost: 5, fromWave: 7, metal: false },
  'tin-roach': { name: 'Tin Roach', types: ['metal', 'swamp'], hp: 540, speed: 0.32, bite: 65, every: 0.9, bounty: 16, cost: 5, fromWave: 6, metal: true },
  'blood-tick': { name: 'Blood Tick', types: ['toxic', 'swamp'], hp: 780, speed: 0.17, bite: 90, every: 1.2, bounty: 22, cost: 7, fromWave: 8, metal: false, drains: 0.8 },
  gnat: { name: 'Gnat', types: ['swamp', 'wind'], hp: 70, speed: 0.78, bite: 22, every: 0.6, bounty: 3, cost: 1, fromWave: 2, metal: false },
  mite: { name: 'Mite', types: ['earth'], hp: 260, speed: 0.3, bite: 35, every: 0.9, bounty: 6, cost: 2, fromWave: 3, metal: false, plate: 6 },
  skater: { name: 'Pond Skater', types: ['water'], hp: 240, speed: 0.7, bite: 48, every: 0.8, bounty: 10, cost: 3, fromWave: 4, metal: false },
  'boss-hornet-queen': { name: 'Hornet Queen', types: ['volcanic', 'wind'], hp: 1900, speed: 0.1, bite: 150, every: 1.2, bounty: 120, cost: 26, fromWave: 99, metal: false, calls: { id: 'crimson-hornet', every: 9, many: 1 } },
  'boss-tyrant': { name: 'The Tyrant', types: ['metal'], hp: 2800, speed: 0.085, bite: 260, every: 1.6, bounty: 200, cost: 48, fromWave: 99, metal: true, calls: { id: 'shield-termite', every: 11, many: 1 } },
  'boss-goliath-stag': { name: 'Goliath Stag', types: ['forest', 'metal'], hp: 2600, speed: 0.1, bite: 220, every: 1.5, bounty: 200, cost: 45, fromWave: 99, metal: true, plate: 10,
    calls: { id: 'stag-beetle', every: 14, many: 1 }, charges: { every: 11, windup: 1.6, speed: 4.2, reach: 3, damage: 700 } },
};
/** The same bugs in other sizes: Alphas are huge, strong and slow, runts small, weak and quick. */
export type Build = 'alpha' | 'runt';
export const BUILDS: Record<Build, { health: number; bite: number; speed: number; bounty: number; size: number }> = {
  alpha: { health: 1.9, bite: 1.5, speed: 0.72, bounty: 2, size: 1.24 },
  runt: { health: 0.42, bite: 0.6, speed: 1.75, bounty: 0.5, size: 0.7 },
};
/** Alphas come from the first of these waves, one more every second wave; runts likewise, in pairs. */
export const ALPHAS_FROM = 4, RUNTS_FROM = 3;
/** How much stronger enemies get with each wave: health, bite, and extra health past the last campaign wave. */
export const GROWTH = { health: 0.07, bite: 0.025, late: 0.14 };
/** The boss of each sixth wave, in turn. */
export const BOSS_EVERY = 6;
export const BOSSES: EnemyId[] = ['boss-hornet-queen', 'boss-tyrant'];

/** Zombie mode: what falls may claw its way back up, once. Bugs finished off by a volcanic bug, a Guardian or their own side stay down. */
export const ZOMBIES = {
  waves: 10, start: 325, /** Seconds in the ground, and to climb out. */ buried: 2.4, climb: 0.9,
  /** How likely a beaten enemy is to rise, in the first wave and more with each one after. */ chance: 0.35, more: 0.04, most: 0.7,
  health: 0.45, pace: 0.8, /** Smaller waves, since many of them come twice. */ budget: 0.95, bossEvery: 5,
};
/** A fallen bug that has turned: slower than the living, as tough as it was brave. */
export const turned = (id: BugId, level: number): EnemyDef => ({ name: `Zombie ${BUGS[id].name}`, types: BUGS[id].types, hp: Math.min(1500, 160 + formOf(id, level).hp * 0.22), speed: 0.27, bite: 55 + level * 15, every: 1.1, bounty: 10, cost: 3, fromWave: 99, metal: false });

/** Every Apex Guardian tramples its own lane once. Each also does one thing of its own as it charges. */
export const GUARDIANS: Record<GuardianId, { name: string; blurb: string; /** In the lanes beside it too. */ damage?: number; stun?: number; slow?: number; push?: number; poison?: number; nectar?: number; mends?: number; again?: boolean; all?: boolean }> = {
  gold: { name: 'Gold', blurb: 'Leaves 150 Nectar behind.', nectar: 150 },
  frost: { name: 'Frost', blurb: 'Slows every enemy in the lanes beside it.', slow: 6 },
  moss: { name: 'Moss', blurb: 'Heals your bugs in its lane and the lanes beside it by half.', mends: 0.5 },
  violet: { name: 'Violet', blurb: 'Poisons the lanes beside it.', poison: 50 },
  magma: { name: 'Magma', blurb: 'Burns the lanes beside it for 200 damage.', damage: 200 },
  steel: { name: 'Steel', blurb: 'Fully repairs your bugs in its lane and the lanes beside it.', mends: 1 },
  gale: { name: 'Gale', blurb: 'Blows enemies in the lanes beside it two tiles back.', push: 2 },
  tide: { name: 'Tide', blurb: 'A wave pushes every enemy on the lawn one tile back.', push: 1, all: true },
  venom: { name: 'Venom', blurb: 'Poisons every enemy on the lawn.', poison: 30, all: true },
  dune: { name: 'Dune', blurb: 'Buries enemies in the lanes beside it: they stand still for four seconds.', stun: 4 },
  crimson: { name: 'Crimson', blurb: 'Tears the lanes beside it for 350 damage.', damage: 350 },
  glacier: { name: 'Glacier', blurb: 'Freezes every enemy on the lawn for three seconds.', stun: 3, all: true },
  storm: { name: 'Storm', blurb: 'Lightning strikes every enemy on the lawn for 180 damage.', damage: 180, all: true },
  diamond: { name: 'Diamond', blurb: 'So hard that it can charge twice.', again: true },
};
export const GUARDIAN_IDS = Object.keys(GUARDIANS) as GuardianId[];
/** Who stands in front of which lane, top to bottom, until the player chooses. */
export const STARTER_GUARD: GuardianId[] = ['gold', 'frost', 'moss', 'violet', 'magma'];
/** After it has been moved, a bug needs this long to dig in before it attacks, and before it can move again. */
export const MOVE = { settle: 0.8, again: 3 };

export const NECTAR = { start: 225, perTick: 25, tickEvery: 5.5, max: 9990 };
export const REST_BETWEEN_WAVES = 12;
export const REFUND = 0.5;
export const SHOT_SPEED = 7;
export const ROLL_SPEED = 3.4;
/** Seconds between a bug starting its attack and the strike landing. Matches the attack animations. */
export const WINDUP = 0.22;
export const ENEMY_WINDUP = 0.21;
/** How much faster a hurt bug with a temper attacks. */
export const furor = (def: BugDef, b: { hp: number; maxHp: number }) => (def.rage && b.hp < b.maxHp * def.rage.below ? def.rage.faster : 0);
export const windupOf = (def: BugDef) => Math.min(def.windup ?? WINDUP, def.every / 2);
export const GUARDIAN_SPEED = 7;

export interface Running { tier: 1 | 2 | 3; until: number }
/** A power-up used while the same one runs. A stronger one takes over; any other adds its time, a weaker one less of it. */
export const running = (was: Running | undefined, p: { tier: 1 | 2 | 3 }, now: number, seconds: number): Running =>
  (was && now < was.until && was.tier >= p.tier ? { tier: was.tier, until: was.until + (seconds * p.tier) / was.tier } : { tier: p.tier, until: now + seconds });
