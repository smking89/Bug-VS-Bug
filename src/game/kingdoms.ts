// The travel map: kingdoms are lands, realms are their regions, and a realm is a short journey of stops
// along trails that split and join, ending at its boss. Nothing here draws: ui/kingdom shows it.
// Names, numbers and rewards are first guesses, kept together here so they are easy to change.
import { type EnemyId } from './data';
import type { BoardId } from './shop';
import type { Weather } from './types';

export type KingdomId = 'insect' | 'arachnid' | 'reptile';
export type RealmId = 'verdant' | 'swamp' | 'crystal' | 'volcanic' | 'webbed' | 'dunes';
export type StopKind = 'home' | 'battle' | 'elite' | 'rival' | 'boss' | 'chest' | 'gold-chest' | 'school' | 'mystery' | 'shop';
export interface Stop {
  id: string; kind: StopKind; name: string;
  /** Where its plaza is painted, as parts of the picture's width and height. */ x: number; y: number;
  /** The stops its trails lead on to. */ next: string[];
}
export interface Realm {
  id: RealmId; kingdom: KingdomId; name: string; about: string;
  /** Its plaza on its kingdom's map. */ x: number; y: number;
  /** Natives, from light to heavy, and one with a trick: the enemies of the old lane battles. */ foes: [EnemyId, EnemyId, EnemyId, EnemyId];
  /** The creatures at home here, which the rival's cards are drawn from, and the one that leads its smaller armies. */ army: string[]; chief: string;
  boss: EnemyId; /** Times the usual health and damage of the rival's army. */ strength: number;
  weather: Weather; board?: BoardId;
  stops: Stop[];
}

// The maps are paintings 1024 by 2048 whose painted border is cut away: what is left starts at 80, 100 and is 864 by 1848.
const X = (x: number) => (x - 80) / 864, Y = (y: number) => (y - 100) / 1848;
/** Width divided by height of every map picture. */
export const MAP_SHAPE = 864 / 1848;
export const KINGDOMS: Record<KingdomId, { name: string; /** Its plaza on the world map. */ x: number; y: number; /** Not in the game yet. */ sealed?: string; /** The way on, at the top of its own map. */ gate?: { x: number; y: number; says: string } }> = {
  insect: { name: 'Insect Kingdom', x: X(518), y: Y(1690), gate: { x: X(512), y: Y(170), says: 'Gate to the Arachnid Kingdom' } },
  arachnid: { name: 'Arachnid Kingdom', x: X(512), y: Y(905), gate: { x: X(600), y: Y(215), says: 'Gate to the Reptile Kingdom' } },
  reptile: { name: 'Reptile Kingdom', x: X(512), y: Y(375), sealed: 'Coming later' },
};
export const KINGDOM_IDS = Object.keys(KINGDOMS) as KingdomId[];

type Spot = [number, number];
/** Eleven stops: two branches of three. */
function long(spots: Spot[], names: string[]): Stop[] {
  const ids = ['start', 'l1', 'l2', 'l3', 'r1', 'r2', 'r3', 'mid', 'ul', 'ur', 'boss'];
  const kinds: StopKind[] = ['home', 'battle', 'school', 'chest', 'elite', 'gold-chest', 'mystery', 'rival', 'shop', 'elite', 'boss'];
  const next: string[][] = [['l1', 'r1'], ['l2'], ['l3'], ['mid'], ['r2'], ['r3'], ['mid'], ['ul', 'ur'], ['boss'], ['boss'], []];
  return ids.map((id, i) => ({ id, kind: kinds[i], name: names[i], x: X(spots[i][0]), y: Y(spots[i][1]), next: next[i] }));
}
/** Nine stops: two branches of two. */
function short(spots: Spot[], names: string[], kinds: StopKind[] = ['home', 'battle', 'chest', 'elite', 'mystery', 'rival', 'shop', 'elite', 'boss']): Stop[] {
  const ids = ['start', 'l1', 'l2', 'r1', 'r2', 'mid', 'ul', 'ur', 'boss'];
  const next: string[][] = [['l1', 'r1'], ['l2'], ['mid'], ['r2'], ['mid'], ['ul', 'ur'], ['boss'], ['boss'], []];
  return ids.map((id, i) => ({ id, kind: kinds[i], name: names[i], x: X(spots[i][0]), y: Y(spots[i][1]), next: next[i] }));
}

/** In the order they open. The gate in the root wall opens once the whole Insect kingdom is won. */
export const REALMS: Realm[] = [
  {
    id: 'verdant', kingdom: 'insect', name: 'Verdant', about: 'Mossy stumps and tall grass under the great hive.', x: X(605), y: Y(1690),
    foes: ['fly', 'stag-beetle', 'armored-rhino', 'crimson-hornet'], army: ['ant-swarm', 'leaf-archer', 'pebble-pillbug', 'leafhopper-scout', 'rhino-beetle'], chief: 'steel-stag',
    boss: 'boss-hornet-queen', strength: 0.62, weather: 'clear',
    stops: long([[520, 1700], [285, 1270], [238, 1075], [322, 870], [725, 1265], [800, 1075], [712, 870], [522, 665], [390, 485], [680, 485], [540, 300]],
      ["Jadehorn's Hollow", 'Hornet scouts', 'Mossroot School', 'Burrow cache', 'Armored patrol', 'Gilded chest', 'Strange glow', "Emberfang's raiders", 'Trader Tent', 'Honor guard', 'The Hornet Queen']),
  },
  {
    id: 'swamp', kingdom: 'insect', name: 'Swamp', about: 'Boardwalks over black water. Fog hides what bites.', x: X(390), y: Y(1175),
    foes: ['gnat', 'skater', 'shield-termite', 'blood-tick'], army: ['toxic-caterpillar', 'tide-strider', 'mire-leech', 'blight-roach', 'needle-mosquito'], chief: 'venom-tanker',
    boss: 'boss-tyrant', strength: 0.68, weather: 'fog', board: 'swamp',
    stops: long([[515, 1690], [330, 1445], [222, 1225], [285, 1000], [700, 1445], [800, 1225], [745, 1000], [512, 790], [278, 572], [752, 572], [512, 400]],
      ['Lantern Dock', 'Gnat cloud', 'Reedbed School', 'Sunken crate', 'Tick nest', 'Drowned hoard', 'Will-o-wisp', 'Bog raiders', 'Stilt Market', 'Root wardens', 'The Tyrant']),
  },
  {
    id: 'crystal', kingdom: 'insect', name: 'Crystal', about: 'Cold caves of singing crystal above still pools.', x: X(622), y: Y(790),
    foes: ['mite', 'tin-roach', 'shield-termite', 'spike-locust'], army: ['permafrost-earwig', 'frostbite-weevil', 'glow-grub', 'frost-moth', 'crystal-scorpion'], chief: 'glacier-mammoth',
    boss: 'boss-goliath-stag', strength: 0.74, weather: 'blizzard', board: 'crystal',
    stops: short([[512, 1650], [175, 1255], [262, 1030], [850, 1255], [762, 1030], [512, 850], [265, 585], [760, 585], [512, 420]],
      ['Shard Landing', 'Mite swarm', 'Geode cache', 'Tin sentries', 'Echoing light', 'Prism raiders', 'Gem Cutter', 'Mirror guard', 'Goliath Stag']),
  },
  {
    id: 'volcanic', kingdom: 'insect', name: 'Volcanic', about: 'Basalt bridges over rivers of fire.', x: X(572), y: Y(420),
    foes: ['crimson-hornet', 'spike-locust', 'armored-rhino', 'tin-roach'], army: ['cinder-flea', 'bombardier', 'lantern-beetle', 'sunburst-wasp', 'magma-beetle'], chief: 'magmafrost-beetle',
    boss: 'boss-hornet-queen', strength: 0.79, weather: 'heatwave', board: 'volcanic',
    stops: short([[512, 1650], [255, 1340], [245, 1065], [770, 1340], [778, 1065], [512, 870], [215, 560], [815, 560], [512, 430]],
      ['Ash Gate', 'Cinder wing', 'Cooled vault', 'Magma patrol', 'Smoking vent', 'Ember raiders', 'Forge Stall', 'Crater guard', 'The Ember Queen']),
  },
  {
    id: 'webbed', kingdom: 'arachnid', name: 'Webbed Forest', about: 'Silk bridges between old trees, under a pale moon.', x: X(512), y: Y(1290),
    foes: ['mite', 'spring-flea', 'black-widow', 'blood-tick'], army: ['static-cricket', 'web-weaver', 'trapdoor-spider', 'eclipse-moth', 'glow-scorpion'], chief: 'spider-commander',
    boss: 'boss-tyrant', strength: 0.84, weather: 'fog', board: 'autumn',
    stops: short([[512, 1680], [230, 1345], [220, 1100], [800, 1345], [818, 1100], [512, 850], [272, 625], [758, 625], [515, 460]],
      ['Silkroot Camp', 'Hatchlings', 'Cocoon cache', 'Widow hunters', 'Humming cocoon', 'Silk raiders', 'Spinner Stall', 'Moon guard', 'The Silk Tyrant'], ['home', 'battle', 'chest', 'elite', 'mystery', 'rival', 'shop', 'elite', 'boss']),
  },
  {
    id: 'dunes', kingdom: 'arachnid', name: 'Scorpion Dunes', about: 'Bones and red arches in a sea of sand.', x: X(515), y: Y(545),
    foes: ['spring-flea', 'spike-locust', 'armored-rhino', 'shield-termite'], army: ['blade-centipede', 'mirage-scarab', 'dune-antlion', 'boulder-dung', 'scorpwasp'], chief: 'rhinomantis',
    boss: 'boss-goliath-stag', strength: 0.88, weather: 'sandstorm', board: 'desert',
    stops: short([[512, 1650], [225, 1320], [308, 1100], [800, 1320], [725, 1100], [518, 890], [302, 680], [732, 680], [518, 525]],
      ['Bone Camp', 'Dune hoppers', 'Dune School', 'Sand stalkers', 'Buried hoard', 'Dune raiders', 'Nomad Tent', 'Sting guard', 'The Dune Goliath'], ['home', 'battle', 'school', 'elite', 'gold-chest', 'rival', 'shop', 'elite', 'boss']),
  },
];
export const realmOf = (id: RealmId) => REALMS.find((r) => r.id === id)!;
export const stopOf = (realm: RealmId, id: string) => realmOf(realm).stops.find((s) => s.id === id)!;
export const isRealm = (id: unknown): id is RealmId => REALMS.some((r) => r.id === id);
export const realmsOf = (k: KingdomId) => REALMS.filter((r) => r.kingdom === k);
/** A kingdom opens when every kingdom before it is won. A sealed one never does. */
export const kingdomOpen = (j: Pick<Journey, 'won'>, k: KingdomId) => !KINGDOMS[k].sealed && KINGDOM_IDS.slice(0, KINGDOM_IDS.indexOf(k)).every((b) => realmsOf(b).every((r) => j.won.includes(r.id)));

export const HEARTS = 3;
/** Coins for each kind of stop. */
export const PRIZE: Record<StopKind, number> = { home: 0, school: 0, shop: 0, mystery: 90, chest: 60, 'gold-chest': 150, battle: 50, elite: 90, rival: 120, boss: 400 };
/** A realm already won pays this share. */
export const AGAIN = 0.25;
/** What the trader asks for a heart. */
export const HEART_PRICE = 80;
/** A trained team meets foes this much weaker, once. */
export const TRAINED = 0.85;
export const isFight = (kind: StopKind) => kind === 'battle' || kind === 'elite' || kind === 'rival' || kind === 'boss';

/** Where the player is. Kept in the save. */
export interface Journey {
  /** Realms whose boss is beaten. */ won: RealmId[];
  /** The realm being travelled, with the last stop reached and every stop visited. */
  realm: RealmId | null; at: string; done: string[];
  hearts: number; /** The school's lesson waits for the next fight. */ trained: boolean;
  /** Decides what the mystery stops hold. */ seed: number;
  /** The most stars won in each fight, by `realm/stop`. Kept for good. */ stars: Record<string, number>;
}
/** How a fight went, as the battle screen tells it. */
export interface Report { won: boolean; /** No heart was lost in the duel. */ clean: boolean; /** At least half the army still stands. */ half: boolean; quick: boolean; /** The leader is alive. */ leader: boolean }
/** A win counts as quick when its fights took no longer than this together, in seconds. */
export const QUICK = 70;
/** What the arena says about a finished duel, as a report. */
export const reportOf = (t: { won: boolean; hearts: number; alive: number; fallen: number; leader: boolean; seconds: number }): Report =>
  ({ won: t.won, clean: t.hearts >= HEARTS, half: t.alive >= t.fallen, quick: t.seconds <= QUICK, leader: t.leader });
/** A star for each, in the order they are listed to the player. */
export const GOALS = ['Win the fight', 'Lose no heart', 'Half your army alive', 'A quick win', 'Your leader survives'] as const;
export const STARS = GOALS.length;
/** Which goals a fight met. */
export const goalsMet = (r: Report) => [r.won, r.won && r.clean, r.won && r.half, r.won && r.quick, r.won && r.leader];
const starKey = (realm: RealmId, stop: string) => `${realm}/${stop}`;
export const starsAt = (j: Pick<Journey, 'stars'>, realm: RealmId, stop: string) => j.stars[starKey(realm, stop)] ?? 0;
/** The stops of a realm that can earn stars: its set fights, not an ambush. */
export const starStops = (realm: RealmId) => realmOf(realm).stops.filter((s) => isFight(s.kind));
export const starsIn = (j: Pick<Journey, 'stars'>, realm: RealmId) => starStops(realm).reduce((n, s) => n + starsAt(j, realm, s.id), 0);
export const starsMost = (realm: RealmId) => starStops(realm).length * STARS;
/** Stars won and to win: in a kingdom, or everywhere that is open to play. */
export function starTotal(j: Pick<Journey, 'stars'>, k?: KingdomId) {
  const realms = REALMS.filter((r) => (k ? r.kingdom === k : true));
  return { won: realms.reduce((n, r) => n + starsIn(j, r.id), 0), most: realms.reduce((n, r) => n + starsMost(r.id), 0) };
}
export const FRESH: Journey = { won: [], realm: null, at: 'start', done: ['start'], hearts: HEARTS, trained: false, seed: 1, stars: {} };

/** Drops anything a different version saved that no longer makes sense. */
export function cleanJourney(raw: unknown): Journey {
  const from = (raw && typeof raw === 'object' ? raw : {}) as Partial<Journey>;
  const won = REALMS.map((r) => r.id).filter((id) => Array.isArray(from.won) && from.won.includes(id));
  const realm = isRealm(from.realm) && realmOpen({ won }, from.realm) ? from.realm : null;
  const seed = Number.isInteger(from.seed) && from.seed! > 0 ? from.seed! % 2147483647 || 1 : 1;
  const stars: Journey['stars'] = {};
  if (from.stars && typeof from.stars === 'object') for (const r of REALMS) for (const st of r.stops) if (isFight(st.kind)) {
    const n = (from.stars as Record<string, unknown>)[starKey(r.id, st.id)];
    if (typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= STARS) stars[starKey(r.id, st.id)] = n;
  }
  if (!realm) return { ...FRESH, won, seed, stars };
  const stops = realmOf(realm).stops, at = stops.some((s) => s.id === from.at) ? from.at! : 'start';
  const done = stops.map((s) => s.id).filter((id) => id === 'start' || id === at || (Array.isArray(from.done) && from.done.includes(id)));
  const hearts = Number.isInteger(from.hearts) && from.hearts! >= 1 && from.hearts! <= HEARTS ? from.hearts! : HEARTS;
  return { won, realm, at, done, hearts, trained: from.trained === true, seed, stars };
}

/** Realms open one after the other. */
export function realmOpen(j: Pick<Journey, 'won'>, id: RealmId) {
  const i = REALMS.findIndex((r) => r.id === id);
  return REALMS.slice(0, i).every((r) => j.won.includes(r.id));
}
/** Why a realm is shut, in words for the player. */
export function shutBy(j: Pick<Journey, 'won'>, id: RealmId) {
  if (realmOpen(j, id)) return null;
  const r = realmOf(id), own = REALMS.filter((x) => x.kingdom === r.kingdom);
  if (own[0].id === id || !realmOpen(j, own[0].id)) return r.kingdom === 'arachnid' ? 'The gate in the root wall opens when the whole Insect Kingdom is yours.' : 'Win the realms before it.';
  const before = REALMS[REALMS.findIndex((x) => x.id === id) - 1];
  return `Beat ${bossName(before)} in ${before.name} first.`;
}
export const bossName = (r: Realm) => r.stops[r.stops.length - 1].name.replace(/^The /, 'the ');

/** Sets out in a realm, or carries on where the player left it. */
export function enter(j: Journey, realm: RealmId): Journey {
  if (!realmOpen(j, realm)) return j;
  if (j.realm === realm) return j;
  return { ...j, realm, at: 'start', done: ['start'], hearts: HEARTS, trained: false, seed: next(j.seed) };
}
/** The stops the trails lead to from here. */
export const ahead = (j: Journey): string[] => (j.realm ? stopOf(j.realm, j.at).next : []);
export const canReach = (j: Journey, stop: string) => ahead(j).includes(stop);

const next = (seed: number) => (seed * 48271) % 2147483647 || 1;
/** What a mystery stop holds: the same each time it is looked at. */
export function mysteryAt(j: Journey, stop: string): 'coins' | 'heart' | 'ambush' {
  let n = j.seed;
  for (const c of stop + (j.realm ?? '')) n = next(n + c.charCodeAt(0));
  const roll = n % 3;
  return roll === 0 ? 'ambush' : roll === 1 && j.hearts < HEARTS ? 'heart' : 'coins';
}
/** Does stepping onto this stop start a fight? */
export function fightsAt(j: Journey, stop: string) {
  if (!j.realm) return false;
  const s = stopOf(j.realm, stop);
  return isFight(s.kind) || (s.kind === 'mystery' && mysteryAt(j, stop) === 'ambush');
}

const share = (j: Journey) => (j.realm && j.won.includes(j.realm) ? AGAIN : 1);
export const prizeAt = (j: Journey, stop: string) => (j.realm ? Math.round(PRIZE[stopOf(j.realm, stop).kind] * share(j)) : 0);

export interface Outcome {
  journey: Journey; coins: number;
  /** What happened, for the screen to tell. */
  told: 'moved' | 'coins' | 'heart' | 'trained' | 'won-fight' | 'lost-heart' | 'driven-back' | 'realm-won';
  /** After a fight: where it was, which goals were met, and whether that beat the stars kept for it. */
  fight?: { realm: RealmId; name: string; goals: boolean[]; stars: number; best: boolean };
}
const move = (j: Journey, stop: string): Journey => ({ ...j, at: stop, done: j.done.includes(stop) ? j.done : [...j.done, stop] });

/** Steps onto a stop without a fight: a chest, the school, the trader, a kind mystery. `buy` takes the trader's heart. */
export function visit(j: Journey, stop: string, buy = false, coins = 0): Outcome | null {
  if (!j.realm || !canReach(j, stop) || fightsAt(j, stop)) return null;
  const s = stopOf(j.realm, stop), on = move(j, stop);
  switch (s.kind) {
    case 'chest': case 'gold-chest': return { journey: on, coins: prizeAt(j, stop), told: 'coins' };
    case 'school': return { journey: { ...on, trained: true }, coins: 0, told: 'trained' };
    case 'mystery': return mysteryAt(j, stop) === 'heart' ? { journey: { ...on, hearts: Math.min(HEARTS, j.hearts + 1) }, coins: 0, told: 'heart' } : { journey: on, coins: prizeAt(j, stop), told: 'coins' };
    case 'shop': return buy && j.hearts < HEARTS && coins >= HEART_PRICE ? { journey: { ...on, hearts: j.hearts + 1 }, coins: -HEART_PRICE, told: 'heart' } : { journey: on, coins: 0, told: 'moved' };
    default: return { journey: on, coins: 0, told: 'moved' };
  }
}

/** After the fight at a stop. A loss costs a heart; with none left the team is driven back to the realm's start.
 *  A plain true or false is a win or a loss with nothing else known. */
export function settle(j: Journey, stop: string, how: boolean | Report): Outcome | null {
  if (!j.realm || !canReach(j, stop) || !fightsAt(j, stop)) return null;
  const s = stopOf(j.realm, stop), report: Report = typeof how === 'boolean' ? { won: how, clean: false, half: false, quick: false, leader: false } : how;
  const goals = goalsMet(report), n = goals.filter(Boolean).length, rated = isFight(s.kind), best = rated && n > starsAt(j, j.realm, stop);
  const stars = best ? { ...j.stars, [starKey(j.realm, stop)]: n } : j.stars;
  const fight = { realm: j.realm, name: s.kind === 'mystery' ? 'Ambush' : s.name, goals, stars: n, best };
  if (!report.won) {
    if (j.hearts > 1) return { journey: { ...j, hearts: j.hearts - 1 }, coins: 0, told: 'lost-heart', fight };
    return { journey: { ...j, at: 'start', done: ['start'], hearts: HEARTS, trained: false, seed: next(j.seed) }, coins: 0, told: 'driven-back', fight };
  }
  const coins = Math.round((s.kind === 'mystery' ? PRIZE.battle : PRIZE[s.kind]) * share(j));
  if (s.kind !== 'boss') return { journey: { ...move(j, stop), trained: false, stars }, coins, told: 'won-fight', fight };
  return { journey: { ...FRESH, won: j.won.includes(j.realm) ? j.won : [...j.won, j.realm], seed: next(j.seed), stars }, coins, told: 'realm-won', fight };
}

const STRONGER: Partial<Record<StopKind, number>> = { battle: 0.9, rival: 1.06, boss: 1.12 };

/** A fight on the map: a duel in the arena against the realm's own creatures. */
export interface MapFight {
  realm: RealmId; stop: string; kind: StopKind; name: string;
  /** The creatures the rival's cards are drawn from, and who leads them: a chief, the rival Emberfang, or the realm's boss. */ army: string[]; leader: string;
  /** Times the usual health and damage of the rival's side. */ strength: number;
}
export function fightAt(j: Journey, stop: string): MapFight | null {
  if (!j.realm || !fightsAt(j, stop)) return null;
  const r = realmOf(j.realm), s = stopOf(j.realm, stop), kind = s.kind === 'mystery' ? 'battle' : s.kind;
  return {
    realm: r.id, stop, kind, name: s.kind === 'mystery' ? 'Ambush' : s.name,
    army: r.army.slice(0, kind === 'battle' ? 3 : kind === 'elite' ? 4 : 5), leader: kind === 'boss' ? r.boss : kind === 'rival' ? 'emberfang' : `chief:${r.chief}`,
    strength: Math.round(r.strength * (STRONGER[kind] ?? 1) * (j.trained ? TRAINED : 1) * 100) / 100,
  };
}
