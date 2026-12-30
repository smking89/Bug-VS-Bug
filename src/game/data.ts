import type { Habitat } from './types';

// All balance numbers live here. Distances are in lawn cells, times in seconds.

export const LANES = 5;
export const COLS = 9;
export const CAMPAIGN_WAVES = 12;

export type UnitId =
  | 'nectar-firefly' | 'rhino-beetle' | 'spitter' | 'ant-swarm' | 'web-weaver' | 'glow-scorpion' | 'thorn-cannon'
  | 'digger-cricket' | 'needle-mosquito' | 'toxic-caterpillar' | 'ladybug-medic' | 'leaf-archer' | 'boulder-dung' | 'tide-strider'
  | 'bombardier' | 'stick-sniper' | 'gale-cicada' | 'frost-moth' | 'volt-dragonfly' | 'dune-antlion' | 'blade-centipede'
  | 'steel-stag' | 'magma-beetle' | 'blade-mantis';
export type HybridId =
  | 'scorpwasp' | 'voltwasp' | 'crystal-scorpion' | 'spider-commander' | 'steel-centistag'
  | 'magmafrost-beetle' | 'dragon-emperor' | 'venom-tanker' | 'twin-bombard' | 'rhinomantis' | 'radiant-moth' | 'celestial-empress';
export type BugId = UnitId | HybridId;
export type EnemyId = 'fly' | 'crimson-hornet' | 'stag-beetle' | 'shield-termite' | 'black-widow' | 'armored-rhino'
  | 'spring-flea' | 'spike-locust' | 'tin-roach' | 'blood-tick' | 'boss-hornet-queen' | 'boss-tyrant' | 'boss-goliath-stag';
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
  'digger-cricket': {
    name: 'Digger Cricket', types: ['earth', 'grassland'], role: 'Brawler', blurb: 'Cheap and back in seconds. Kicks whatever comes close.',
    cost: 50, recharge: 3, hp: 420, damage: 34, every: 1, range: 1,
  },
  'needle-mosquito': {
    name: 'Needle Mosquito', types: ['swamp'], role: 'Shooter', blurb: 'A stream of small needles down the whole lane.',
    cost: 75, recharge: 5, hp: 260, damage: 12, every: 0.7, range: 20, shot: 'spit',
  },
  'toxic-caterpillar': {
    name: 'Toxic Caterpillar', types: ['toxic', 'grassland'], role: 'Poison', blurb: 'A poison cloud that soaks everything within two tiles.',
    cost: 75, recharge: 6, hp: 700, damage: 12, every: 2, range: 2, poison: { perSecond: 16, seconds: 3 },
  },
  'ladybug-medic': {
    name: 'Ladybug Medic', types: ['grassland'], role: 'Healer', blurb: 'Heals the bugs on the tiles around it. Does not fight.',
    cost: 75, recharge: 10, hp: 450, damage: 0, every: 2.5, range: 0, mends: 0.03,
  },
  'leaf-archer': {
    name: 'Leaf Archer', types: ['forest', 'grassland'], role: 'Shooter', blurb: 'Steady razor leaves that hit harder than stingers.',
    cost: 100, recharge: 6, hp: 300, damage: 34, every: 1.5, range: 20, shot: 'thorn',
  },
  'boulder-dung': {
    name: 'Boulder Dung', types: ['earth'], role: 'Artillery', blurb: 'Rolls its boulder down the lane, over up to three enemies.',
    cost: 125, recharge: 9, hp: 600, damage: 40, every: 3, range: 20, shot: 'thorn', rolls: 3,
  },
  'tide-strider': {
    name: 'Tide Strider', types: ['water'], role: 'Control', blurb: 'Water blasts that shove enemies back.',
    cost: 125, recharge: 9, hp: 340, damage: 24, every: 2, range: 20, shot: 'web', push: 0.16,
  },
  bombardier: {
    name: 'Bombardier', types: ['volcanic'], role: 'Area', blurb: 'A jet of fire that burns everything up to 2.5 tiles away.',
    cost: 125, recharge: 8, hp: 480, damage: 36, every: 1.5, range: 2.5, poison: { perSecond: 12, seconds: 2 },
  },
  'stick-sniper': {
    name: 'Stick Sniper', types: ['forest'], role: 'Sniper', blurb: 'One huge shot every four seconds.',
    cost: 150, recharge: 10, hp: 220, damage: 120, every: 4, range: 20, shot: 'spit',
  },
  'gale-cicada': {
    name: 'Gale Cicada', types: ['wind'], role: 'Control', blurb: 'A wall of sound that pushes back every enemy within four tiles.',
    cost: 150, recharge: 11, hp: 380, damage: 18, every: 2.6, range: 4, push: 0.2,
  },
  'frost-moth': {
    name: 'Frost Moth', types: ['snow', 'wind'], role: 'Control', blurb: 'Freezing bursts that slow whole groups.',
    cost: 150, recharge: 10, hp: 320, damage: 22, every: 1.8, range: 20, shot: 'ice', splash: 0.9, slow: { factor: 0.55, seconds: 2 },
  },
  'volt-dragonfly': {
    name: 'Volt Dragonfly', types: ['electric', 'wind'], role: 'Shooter', blurb: 'Lightning that jumps to enemies close behind.',
    cost: 175, recharge: 10, hp: 320, damage: 36, every: 1.3, range: 20, shot: 'lightning', splash: 0.9,
  },
  'dune-antlion': {
    name: 'Dune Antlion', types: ['desert'], role: 'Ambusher', blurb: 'One giant bite, then five seconds to dig back in.',
    cost: 150, recharge: 10, hp: 900, damage: 280, every: 5, range: 1,
  },
  'blade-centipede': {
    name: 'Blade Centipede', types: ['metal', 'earth'], role: 'Brawler', blurb: 'Rapid slashes at everything within reach.',
    cost: 175, recharge: 11, hp: 950, damage: 34, every: 0.45, range: 1.4,
  },
  'steel-stag': {
    name: 'Steel Stag', types: ['metal'], role: 'Tank', blurb: 'A wall of steel with crushing jaws.',
    cost: 175, recharge: 18, hp: 3000, damage: 60, every: 1.3, range: 1,
  },
  'magma-beetle': {
    name: 'Magma Beetle', types: ['volcanic', 'earth'], role: 'Tank', blurb: 'Tough shell, and its ram sets enemies on fire.',
    cost: 200, recharge: 18, hp: 2400, damage: 40, every: 1.2, range: 1.1, poison: { perSecond: 25, seconds: 3 },
  },
  'blade-mantis': {
    name: 'Blade Mantis', types: ['forest', 'metal'], role: 'Brawler', blurb: 'Heavy scythes cut down whatever reaches it.',
    cost: 225, recharge: 14, hp: 900, damage: 95, every: 0.8, range: 1.3,
  },
};
export const UNIT_ORDER = Object.keys(UNITS) as UnitId[];
export const TEAM_SIZE = 6;
export const STARTER_TEAM: UnitId[] = ['nectar-firefly', 'rhino-beetle', 'spitter', 'web-weaver', 'glow-scorpion', 'thorn-cannon'];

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
  rhinomantis: {
    name: 'Rhinomantis', types: ['metal', 'forest'], role: 'Hybrid brawler', blurb: 'Horn and scythes. Huge cuts to everything close, and they shove.',
    hp: 2600, damage: 130, every: 0.9, range: 1.5, push: 0.08,
  },
  'radiant-moth': {
    name: 'Radiant Moth', types: ['wind', 'electric'], role: 'Hybrid support', blurb: 'Blinding light that slows whole groups, and it heals the bugs around it.',
    hp: 900, damage: 48, every: 1.5, range: 20, shot: 'lightning', splash: 1.2, slow: { factor: 0.5, seconds: 2 }, mends: 0.02,
  },
  'celestial-empress': {
    name: 'Celestial Empress', types: ['electric', 'snow'], role: 'Hybrid legend', blurb: 'Falling stars that freeze and burst across the lane.',
    hp: 1100, damage: 95, every: 1.3, range: 20, shot: 'ice', splash: 1.5, slow: { factor: 0.35, seconds: 2 },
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
  ['rhino-beetle', 'blade-mantis', 'rhinomantis'],
  ['frost-moth', 'nectar-firefly', 'radiant-moth'],
  ['frost-moth', 'volt-dragonfly', 'celestial-empress'],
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
  'digger-cricket': { names: ['Tunnel Brawler', 'Quake Cricket'], ability: 'Kicks shove enemies back.', gains: { push: 0.12 } },
  'needle-mosquito': { names: ['Blood Lancer', 'Crimson Impaler'], ability: 'Drinks what it hits, so it keeps healing.', gains: { regen: 0.04 } },
  'toxic-caterpillar': { names: ['Plague Crawler', 'Blight Emperor'], ability: 'The cloud reaches three and a half tiles.', gains: { range: 3.5 } },
  'ladybug-medic': { names: ['Field Surgeon', 'Saint of Shells'], ability: 'Heals almost twice as fast.', gains: { mends: 0.09 }, second: { mends: 0.05 } },
  'leaf-archer': { names: ['Thornwood Ranger', 'Verdant Marksman'], ability: 'Leaves burst into cutting shards.', gains: { splash: 0.8 } },
  'boulder-dung': { names: ['Rockroller', 'Meteor Scarab'], ability: 'The boulder flattens six enemies and knocks them back.', gains: { rolls: 6, push: 0.15 } },
  'tide-strider': { names: ['Wave Rider', 'Tsunami Lord'], ability: 'Waves push back whole groups.', gains: { splash: 1.2, push: 0.22 } },
  bombardier: { names: ['Fire Belcher', 'Inferno Bomber'], ability: 'The fire reaches four tiles.', gains: { range: 4 } },
  'stick-sniper': { names: ['Longshot Mantid', 'Deadeye Phantom'], ability: 'Fires almost twice as often.', gains: { every: 2.3 } },
  'gale-cicada': { names: ['Storm Singer', 'Hurricane Cicada'], ability: 'The wave reaches six tiles and slows.', gains: { range: 6, slow: { factor: 0.6, seconds: 1.5 } } },
  'frost-moth': { names: ['Blizzard Moth', 'Winter Empress'], ability: 'Nearly freezes whole groups.', gains: { slow: { factor: 0.2, seconds: 2 } } },
  'volt-dragonfly': { names: ['Storm Glider', 'Tempest Dragon'], ability: 'Lightning jumps further and stuns for a moment.', gains: { splash: 1.8, slow: { factor: 0.1, seconds: 0.5 } } },
  'dune-antlion': { names: ['Sand Maw', 'Desert Devourer'], ability: 'Digs back in twice as fast.', gains: { every: 2.5 } },
  'blade-centipede': { names: ['Razor Crawler', 'Thousand Blades'], ability: 'Blades reach two and a half tiles.', gains: { range: 2.5 } },
  'steel-stag': { names: ['Iron Mauler', 'Titanium Overlord'], ability: 'Repairs its own armor.', gains: { regen: 0.025 } },
  'magma-beetle': { names: ['Lava Juggernaut', 'Volcano King'], ability: 'Burns everything within two tiles.', gains: { range: 2 } },
  'blade-mantis': { names: ['Reaper Mantis', 'Death Scythe'], ability: 'Its armor grows back in battle.', gains: { regen: 0.04 } },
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
export const windupOf = (def: BugDef) => Math.min(def.windup ?? WINDUP, def.every / 2);
export const GUARDIAN_SPEED = 7;
