// Rules of the arena duel. No drawing in here, so matches can be played without a screen (tests/arena.test.ts).
// The floor is 300 wide and 460 long. The rival starts at the top (small y), you at the bottom.
// Each round both sides pick 1 of 3 cards three times, back and forth, the player sets a formation, and the fight plays itself.
// The loser of a round drops a heart. The fallen go to a graveyard and stay there unless a card or power-up returns them.
import { BUGS, type BugDef, GUARDIANS, type GuardianId } from './data';

export const FW = 300, FH = 460, MID = FH / 2;
export const FIGHT_TIME = 38, PICK_TIME = 30, FORM_TIME = 20, PICKS = 3, HEARTS = 3;
export type Side = 'you' | 'foe';
export type Rarity = 'N' | 'R' | 'SR' | 'SSR' | 'UR';
export type PowerId = 'quake' | 'rush' | 'revive';
/** A line on the floor, as points. */
export type Line = [number, number][];
/** How a side starts a fight: null for rows, or lines for the front, the middle and the back. */
export type Lines = Line[] | null;
/** A formation as a deck keeps it: a ready shape, or three drawn lines with x from 0 to 1 across and y from 0 at the middle line to 1 at the back edge. */
export type Formation = null | 'wedge' | 'pincer' | Line[];
/** A deck as the deck screen saves it. Only creatures, power-ups and the formation are used here. */
export interface ArenaDeck { name: string; creatures: string[]; powerups?: string[]; formation?: Formation; /** The Royal that leads from the back, and the Apex that arrives late. '' or left out for none. */ royal?: string; apex?: string }

export interface Kind {
  name: string; rar: Rarity; /** How many one card adds. */ group: number; move: 'walk' | 'fly' | 'dig';
  /** Where it lines up: 0 front, 1 middle, 2 back. */ row: 0 | 1 | 2;
  hp: number; dmg: number; cd: number; range: number; speed: number; size: number; does: string;
  /** Gets up once after falling. */ regen?: boolean; shot?: boolean; /** Seconds its hits slow a rival. */ slow?: number; heal?: number; hero?: boolean;
  /** A Royal: what it gives those near it. */ royal?: RoyalBoost; /** An Apex Guardian. */ apex?: GuardianId;
}
/** How many creatures a card puts on the floor, by rarity: one leader and its helpers. */
export const GROUP: Record<Rarity, number> = { N: 3, R: 3, SR: 2, SSR: 2, UR: 1 };
/** A card's leader is tougher and hits harder than its helpers. */
export const LEAD = { hp: 1.6, dmg: 1.3 }, HELPER = { hp: 0.8 };
/** The most creatures a side has on the floor at once. The rest wait behind and step in as others fall. */
export const FLOOR = 12;
/** The creatures the duel was balanced with. Every other creature of the game gets its numbers from kindOf. */
const TUNED: Record<string, Kind> = {
  'ant-swarm': { name: 'Ant Swarm', rar: 'N', group: 3, move: 'walk', row: 0, hp: 112, dmg: 9, cd: 0.7, range: 15, speed: 50, regen: true, size: 1, does: 'Regrows once' },
  'rhino-beetle': { name: 'Rhino Beetle', rar: 'SR', group: 2, move: 'walk', row: 0, hp: 240, dmg: 15, cd: 1.1, range: 18, speed: 36, size: 1.25, does: 'Tough front line' },
  'digger-cricket': { name: 'Digger Cricket', rar: 'SR', group: 2, move: 'dig', row: 1, hp: 104, dmg: 16, cd: 0.9, range: 16, speed: 62, size: 1, does: 'Digs to the back row' },
  spitter: { name: 'Spitter', rar: 'R', group: 3, move: 'fly', row: 2, hp: 90, dmg: 15.5, cd: 1.0, range: 85, speed: 66, shot: true, size: 0.92, does: 'Flies and shoots' },
  'web-weaver': { name: 'Web Weaver', rar: 'R', group: 3, move: 'walk', row: 2, hp: 86, dmg: 12, cd: 1.2, range: 105, speed: 36, shot: true, slow: 1.6, size: 1, does: 'Webs slow rivals' },
  'nectar-firefly': { name: 'Nectar Firefly', rar: 'SSR', group: 2, move: 'fly', row: 2, hp: 75, dmg: 0, heal: 26, cd: 1.0, range: 80, speed: 60, size: 0.92, does: 'Heals your side' },
  jadehorn: { name: 'Jadehorn', rar: 'UR', group: 1, move: 'walk', row: 1, hp: 520, dmg: 32, cd: 1.2, range: 22, speed: 40, hero: true, size: 1.8, does: 'Leads your army' },
  emberfang: { name: 'Emberfang', rar: 'UR', group: 1, move: 'walk', row: 1, hp: 520, dmg: 32, cd: 1.2, range: 22, speed: 40, hero: true, size: 1.8, does: 'Leads the rival army' },
};
/** What a Royal gives while it stands: ant, one more creature on the first card of each round; bee, flyers near her strike faster; beetle, those near him take less harm; spider, rivals near her are slowed. */
export type RoyalBoost = 'more' | 'swift' | 'guard' | 'web';
export type Order = 'charge' | 'hold' | 'retreat';
/** Royals: one a side. They stand at the back, hit softly from afar, and their boost ends when they fall. */
export const ROYAL = {
  /** How far a Royal's boost reaches on the floor. */ reach: 120,
  swift: 1.15, guard: 0.92, webMove: 0.8, webStrike: 0.95,
  /** An order lasts this long, and the next one can be given after the wait. */ lasts: 4, wait: 20,
  charge: { move: 1.2, strike: 1.08 }, hold: { harm: 0.45 }, retreat: { heal: 0.07, harm: 0.5 },
};
const royal = (name: string, boost: RoyalBoost, does: string): Kind => ({ name, rar: 'SSR', group: 1, move: 'walk', row: 2, hp: 140, dmg: 3, cd: 1.0, range: 95, speed: 34, shot: true, size: 1.5, does, royal: boost });
const ROYALS: Record<string, Kind> = {
  'royal-ant': royal('Ant Queen', 'more', 'Your first card each round brings one more'),
  'royal-bee': royal('Bee Queen', 'swift', 'Flyers near her strike faster'),
  'royal-beetle': royal('Beetle King', 'guard', 'Those near him take less harm'),
  'royal-spider': royal('Spider Queen', 'web', 'Rivals near her are slowed'),
};
export const ROYAL_IDS = Object.keys(ROYALS);
export const ORDERS: Record<Order, { name: string; does: string }> = { charge: { name: 'Charge', does: 'Faster and fiercer for 4 seconds' }, hold: { name: 'Hold', does: 'Stand fast and take less harm' }, retreat: { name: 'Retreat', does: 'Fall back and mend' } };
/** Apex Guardians: one a match. It charges up while your side fights, arrives late from your back edge, makes its one huge move and fights on, slowly, until that fight ends. Then it leaves for the rest of the match. */
export const APEX = {
  /** Harm taken, and half the harm dealt, that a side must gather before its Apex arrives. */ need: 7200,
  hp: 480, dmg: 32, cd: 2.2, speed: 24, size: 2.1,
  /** Seconds between the entrance and the move. */ wind: 1.1,
  damage: 0.27, push: 50, stun: 0.75, poisonFor: 6, poison: 0.25, back: 3, mends: 0.5,
};
/** A deck's Apex is a Guardian's id; on the floor it is named `apex:` and that id. */
export const APEX_ID = 'apex:';
export const APEX_DOES: Record<GuardianId, string> = {
  gold: 'Calls 3 back from your graveyard', frost: 'Slows every rival for 6 seconds', moss: 'Heals your side by half', violet: 'Poisons every rival', magma: 'Burns every rival',
  steel: 'Fully heals your side', gale: 'Blows every rival far back', tide: 'A wave pushes every rival back', venom: 'Poisons every rival', dune: 'Buries every rival for 3 seconds',
  crimson: 'Tears into every rival', glacier: 'Freezes every rival for 2 seconds', storm: 'Lightning strikes every rival', diamond: 'Twice as tough, strikes twice as often',
};
/** The realm bosses of the travel map, as the rival's leader. Their pictures are the enemies' own. */
const BOSSES: Record<string, Kind> = {
  'boss-hornet-queen': { name: 'Hornet Queen', rar: 'UR', group: 1, move: 'walk', row: 1, hp: 600, dmg: 30, cd: 1.0, range: 24, speed: 44, hero: true, size: 2, does: 'Leads the rival army' },
  'boss-tyrant': { name: 'The Tyrant', rar: 'UR', group: 1, move: 'walk', row: 1, hp: 760, dmg: 38, cd: 1.5, range: 24, speed: 32, hero: true, size: 2.1, does: 'Leads the rival army' },
  'boss-goliath-stag': { name: 'Goliath Stag', rar: 'UR', group: 1, move: 'walk', row: 1, hp: 680, dmg: 36, cd: 1.3, range: 24, speed: 38, hero: true, size: 2.1, does: 'Leads the rival army' },
};
/** A creature that leads a rival army on the map is named `chief:` and its own id. */
export const CHIEF = 'chief:';
export const plainId = (id: string) => (id.startsWith(CHIEF) ? id.slice(CHIEF.length) : id);
/** Who leads the rival, and how strong its army is: times the usual health and damage. */
export interface Rival { leader?: string; strength?: number }
/** How a match went for you, for the map's stars. */
export interface Tally { won: boolean; rounds: number; hearts: number; alive: number; fallen: number; leader: boolean; seconds: number }
/** How rare the older creatures' cards are. Newer ones say so in bugs.json. */
const RARE: Record<string, Rarity> = {};
const rare = (r: Rarity, ids: string) => { for (const id of ids.split(' ')) RARE[id] = r; };
rare('N', 'toxic-caterpillar needle-mosquito boulder-dung');
rare('R', 'leaf-archer ladybug-medic bombardier tide-strider stick-sniper gale-cicada');
rare('SR', 'glow-scorpion thorn-cannon frost-moth volt-dragonfly dune-antlion blade-centipede scorpwasp voltwasp crystal-scorpion spider-commander');
rare('SSR', 'blade-mantis steel-stag magma-beetle steel-centistag magmafrost-beetle rhinomantis radiant-moth venom-tanker twin-bombard');
rare('UR', 'dragon-emperor celestial-empress mantis-sovereign solaris-monarch cataclysm-worm tempest-archon crystalline-behemoth');
const FLIES = /wasp|moth|firefly|mosquito|cicada|lacewing|dragonfly|hornet|archon|empress|monarch/, DIGS = /digger|antlion|trapdoor|worm/;
const made: Record<string, Kind | null> = {};
/** A creature's numbers in the arena, or null when the game has no such creature. */
export function kindOf(id: string): Kind | null {
  if (TUNED[id]) return TUNED[id];
  if (id in made) return made[id];
  if (BOSSES[id]) return (made[id] = BOSSES[id]);
  if (ROYALS[id]) return (made[id] = ROYALS[id]);
  if (id.startsWith(APEX_ID)) {
    const g = id.slice(APEX_ID.length) as GuardianId, twice = !!GUARDIANS[g]?.again;
    return (made[id] = GUARDIANS[g] ? { name: GUARDIANS[g].name, rar: 'UR', group: 1, move: 'walk', row: 0, hp: APEX.hp * (twice ? 2 : 1), dmg: APEX.dmg, cd: APEX.cd / (twice ? 2 : 1), range: 24, speed: APEX.speed, size: APEX.size, does: APEX_DOES[g], apex: g } : null);
  }
  if (id.startsWith(CHIEF)) {
    // A chief is a smaller leader than the heroes: its own creature, grown.
    const own = kindOf(id.slice(CHIEF.length));
    return (made[id] = own && { ...TUNED.emberfang, name: `${own.name} Chief`, hp: 400, dmg: 26, size: 1.55, move: 'walk', row: 1 });
  }
  const d = (BUGS as Record<string, BugDef | undefined>)[id];
  if (!d) return (made[id] = null);
  const rar = (d.rarity as Rarity | undefined) ?? RARE[id] ?? 'R', group = GROUP[rar] ?? 4;
  const far = !!d.shot || d.range >= 5, heals = d.damage <= 0, move = FLIES.test(id) ? 'fly' : DIGS.test(id) ? 'dig' : 'walk';
  const tank = /tank/i.test(d.role) || d.hp >= 1900, front = tank || /brawler|area/i.test(d.role);
  const cd = Math.max(0.5, Math.min(1.6, d.every * 0.7));
  // Every card is worth about the same: fewer creatures on a card are tougher and hit harder.
  let hp = 40 + d.hp * 0.08, dps = Math.max(7, Math.min(24, 6 + (d.damage / Math.max(0.3, d.every)) * 0.35));
  const worth = heals ? 0 : far || move !== 'walk' ? 3700 : 5400;
  if (worth) { const k = Math.sqrt(worth / (group * hp * dps)); hp *= k * (tank ? 1.25 : 1); dps *= k / (tank ? 1.25 : 1); } else hp = 160 / group;
  const does = heals ? 'Heals your side' : move === 'dig' ? 'Digs to the back row' : far && move === 'fly' ? 'Flies and shoots' : move === 'fly' ? 'Flies past the front' : far && d.slow ? 'Slows rivals from afar' : far ? 'Shoots from the back' : tank ? 'Tough front line' : d.regen ? 'Regrows once' : 'Fights up close';
  return (made[id] = {
    name: d.name, rar, group, move, row: far || heals ? 2 : front ? 0 : 1, hp: Math.round(hp), dmg: heals ? 0 : Math.round(dps * cd * 10) / 10, cd, range: far ? 95 : heals ? 80 : tank ? 18 : 16,
    speed: move === 'fly' ? 64 : move === 'dig' ? 60 : tank ? 36 : far ? 38 : 48, size: rar === 'UR' ? 1.5 : tank ? 1.25 : move === 'fly' ? 0.92 : 1, does,
    ...(heals ? { heal: 40 / group } : {}), ...(far ? { shot: true } : {}), ...(far && d.slow ? { slow: 1.6 } : {}), ...(d.regen ? { regen: true } : {}),
  });
}
const K = (id: string) => kindOf(id)!;

/** Decks to play with until the player has built one. */
export const DECKS: Record<string, ArenaDeck & { does: string }> = {
  stampede: { name: 'Stampede', does: 'A wall that walks', royal: 'royal-beetle', apex: 'steel', creatures: ['ant-swarm', 'rhino-beetle', 'digger-cricket', 'nectar-firefly'] },
  sky: { name: 'Sky Swarm', does: 'Wings and webs', royal: 'royal-bee', apex: 'gale', creatures: ['spitter', 'web-weaver', 'nectar-firefly', 'ant-swarm'] },
  ambush: { name: 'Ambush', does: 'Strikes from below', royal: 'royal-spider', apex: 'dune', creatures: ['digger-cricket', 'web-weaver', 'spitter', 'rhino-beetle'] },
};
/** Ready shapes for your half. Drawn lines use the same form. */
export const SHAPES: Record<'rows' | 'wedge' | 'pincer', Lines> = {
  rows: null,
  wedge: [[[40, FH - 120], [150, FH - 195], [260, FH - 120]], [[95, FH - 95], [205, FH - 95]], [[50, FH - 40], [250, FH - 40]]],
  pincer: [[[28, FH - 195], [48, FH - 125], [150, FH - 105], [252, FH - 125], [272, FH - 195]], [[110, FH - 72], [190, FH - 72]], [[60, FH - 30], [240, FH - 30]]],
};
/** Three straight lines, which drawn lines replace one by one. */
export const PLAIN_LINES: Line[] = [[[40, FH - 110], [260, FH - 110]], [[90, FH - 70], [210, FH - 70]], [[50, FH - 30], [250, FH - 30]]];
export const POWER: Record<PowerId, { name: string; does: string }> = { quake: { name: 'Quake', does: 'Shakes rival walkers' }, rush: { name: 'Rush', does: 'Your side starts faster' }, revive: { name: 'Revive', does: 'Returns 4 from your graveyard' } };
/** What the deck screen's power-ups do in the arena. The rest have no arena rules yet and are skipped. */
const DECK_POWER: Record<string, PowerId> = { earthquake: 'quake', 'nectar-rush': 'rush', 'grave-call': 'revive', 'last-stand': 'revive', quake: 'quake', rush: 'rush', revive: 'revive' };
const PRIZES = ['glow-scorpion', 'thorn-cannon', 'blade-mantis', 'frost-moth', 'scorpwasp', 'voltwasp'];
export const TUNE = { comebackCard: 1, comebackReturn: 0, comebackShare: 0.7, powerChance: 0.6, reviveCount: 4, weak: 0.5, ramp: 0.09, rampFrom: 12 };
const other = (s: Side): Side => (s === 'you' ? 'foe' : 'you');
const SIDES: Side[] = ['you', 'foe'];

/** A deck's formation on the floor, and back. */
export function linesOf(f: Formation | undefined): Lines {
  if (!f) return null;
  if (typeof f === 'string') return SHAPES[f] ?? null;
  return f.length ? f.map((l) => l.map(([x, y]) => [x * FW, MID + y * (FH - MID)] as [number, number])) : null;
}
export const formationOf = (lines: Line[]): Line[] => lines.map((l) => l.map(([x, y]) => [Math.round((x / FW) * 1000) / 1000, Math.round(((y - MID) / (FH - MID)) * 1000) / 1000] as [number, number]));

/** What a side's fortress brings (game/fortress.ts makes it). Left out, a match plays exactly as without one. */
export interface Fort {
  /** Each tower shoots once a round, at FORT.fireAt: a thorn at the strongest rival, acid at rivals standing together. */ towers?: { kind: 'thorn' | 'acid'; harm: number }[];
  /** The share of harm taken off this side's creatures in the third of the floor by their own gate. */ gate?: number;
  /** Seconds of rush for the whole side, once a match, at the first showdown. */ banner?: number;
  /** Levels of the power-ups the side has made. Only these are offered, and higher levels are stronger. */ lab?: Partial<Record<PowerId, number>>;
  /** Times the usual health and harm, by creature, and for every creature not named. */ might?: Record<string, number>; all?: number;
}
export const FORT = { fireAt: 3, splash: 42, most: 4, /** The gate never takes off more than this. */ gateMost: 0.12, quake: 0.08, rush: 1 };
export interface Recruit { rid: number; kind: string; weak: boolean; regenUsed: boolean; fell?: boolean; /** The big one of its card; the rest are its helpers. */ lead?: boolean }
export interface Unit {
  id: number; rid: number; side: Side; kind: string; x: number; y: number; hp: number; max: number; cd: number;
  /** Digging under the floor. */ lead: boolean; under: boolean; slowT: number; /** Cannot move or strike. */ stunT: number; poisonT: number; poison: number; rushT: number; /** Counts down while it strikes. */ swing: number; moving: boolean; face: 1 | -1; target: Unit | null; think: number;
}
export interface Step { offers: string[]; /** Which pick of the round, from 1. */ n?: number; comeback?: boolean; prize?: boolean }
export type ArenaEvent =
  | { t: 'round' | 'formup' | 'fight' | 'drop' | 'over' }
  | { t: 'join'; side: Side; kind: string; n: number }
  | { t: 'power'; side: Side; power: PowerId }
  | { t: 'back'; side: Side; n: number }
  | { t: 'quake' | 'rush'; side: Side }
  | { t: 'hit' | 'shot'; x: number; y: number; fx: number; fy: number; side: Side; kind: string; hero: boolean }
  | { t: 'heal' | 'rise'; x: number; y: number }
  | { t: 'enter'; x: number; y: number; side: Side }
  | { t: 'die'; x: number; y: number; side: Side; kind: string; stays: boolean }
  | { t: 'order'; side: Side; order: Order; x: number; y: number }
  | { t: 'apex'; side: Side; id: GuardianId; x: number; y: number }
  | { t: 'move'; side: Side; id: GuardianId }
  | { t: 'prize'; side: Side; card?: string }
  | { t: 'tower'; side: Side; kind: 'thorn' | 'acid'; x: number; y: number; fx: number; fy: number }
  | { t: 'banner'; side: Side }
  | { t: 'end'; who: Side | 'draw' };

export class Match {
  seed: number;
  readonly deck: Record<Side, ArenaDeck>;
  private readonly cards: Record<Side, string[]>;
  private readonly powers: Record<Side, PowerId[]>;
  form: Record<Side, Lines>;
  taken: { side: Side; card: string }[] = [];
  round = 0;
  phase: 'pick' | 'fight' | 'rest' | 'over' = 'pick';
  hearts: Record<Side, number> = { you: HEARTS, foe: HEARTS };
  roster: Record<Side, Recruit[]> = { you: [], foe: [] };
  grave: Record<Side, Recruit[]> = { you: [], foe: [] };
  units: Unit[] = [];
  events: ArenaEvent[] = [];
  /** Cards you won from the middle. */
  prizes: string[] = [];
  bonus: Record<Side, number> = { you: 0, foe: 0 };
  power: Record<Side, PowerId[]> = { you: [], foe: [] };
  lastLoser: Side | 'draw' | null = null;
  over: { who: Side } | null = null;
  /** Your picks still to make this round. */
  steps: Step[] = [];
  foeSteps: Step[] = [];
  /** Seconds left to pick, to form up, to fight or to rest. */
  left = 0;
  /** Seconds into the fight. */
  t = 0;
  drop: { x: number; y: number; type: 'card' | 'pick' } | null = null;
  log: { round: number; who: Side | 'draw'; t: number; you: number; foe: number }[] = [];
  /** How much room a creature takes: creatures are drawn large, so they stand well apart. */
  space = 3;
  /** Times the usual health and damage, for the rival's side. */
  strength = 1;
  /** Those waiting behind each side for room on the floor. */
  bench: Record<Side, Recruit[]> = { you: [], foe: [] };
  /** Each side's Royal and Apex, '' for none. */
  readonly royal: Record<Side, string> = { you: '', foe: '' };
  readonly apex: Record<Side, GuardianId | ''> = { you: '', foe: '' };
  /** How far each Apex has charged, up to APEX.need; it keeps its charge between rounds. */
  charge: Record<Side, number> = { you: 0, foe: 0 };
  apexCame: Record<Side, boolean> = { you: false, foe: false };
  /** The order in force on each side, the seconds it still lasts, and the wait until the next. */
  order: Record<Side, Order | null> = { you: null, foe: null };
  orderT: Record<Side, number> = { you: 0, foe: 0 };
  orderWait: Record<Side, number> = { you: 0, foe: 0 };
  /** Sides that give their own orders: the rival always, you only in matches played without a screen. */
  selfOrders: Record<Side, boolean> = { you: false, foe: true };
  private pending: { side: Side; id: GuardianId; t: number }[] = [];
  private nextIn = 0;
  private nextId = 1;
  private dropped = false;
  readonly fort: Record<Side, Fort | null>;
  private fired = true;
  private rallied: Record<Side, boolean> = { you: false, foe: false };

  /** A deck is one of the ready decks by name, or one the player built. The rival gets a ready deck when none is given. */
  constructor(seed = 1, decks: { you?: ArenaDeck | string; foe?: ArenaDeck | string; rival?: Rival; fort?: Partial<Record<Side, Fort>> } = {}) {
    this.seed = seed >>> 0 || 1;
    this.fort = { you: decks.fort?.you ?? null, foe: decks.fort?.foe ?? null };
    const deckOf = (d: ArenaDeck | string | undefined, or: string) => (typeof d === 'string' ? DECKS[d] : d) ?? DECKS[or];
    this.deck = { you: deckOf(decks.you, 'stampede'), foe: deckOf(decks.foe, this.pick(Object.keys(DECKS))) };
    const cardsOf = (d: ArenaDeck) => { const c = [...new Set(d.creatures.filter((id) => kindOf(id)))]; for (const id of DECKS.stampede.creatures) if (c.length < 3 && !c.includes(id)) c.push(id); return c; };
    const powersOf = (d: ArenaDeck) => { const p = [...new Set((d.powerups ?? []).map((id) => DECK_POWER[id]).filter(Boolean))]; return p.length ? p : (Object.keys(POWER) as PowerId[]); };
    this.cards = { you: cardsOf(this.deck.you), foe: cardsOf(this.deck.foe) };
    this.powers = { you: powersOf(this.deck.you), foe: powersOf(this.deck.foe) };
    // A side with a Lab is offered only the power-ups it has made.
    for (const side of SIDES) { const lab = this.fort[side]?.lab; if (lab) this.powers[side] = this.powers[side].filter((p) => (lab[p] ?? 0) > 0); }
    this.form = { you: linesOf(this.deck.you.formation), foe: linesOf(this.deck.foe.formation) ?? SHAPES[this.pick(['rows', 'wedge', 'pincer'] as const)] };
    this.strength = decks.rival?.strength ?? 1;
    this.add('you', 'jadehorn', 1); this.add('foe', decks.rival?.leader && kindOf(decks.rival.leader)?.hero ? decks.rival.leader : 'emberfang', 1);
    for (const side of SIDES) {
      const d = this.deck[side];
      if (d.royal && ROYALS[d.royal]) { this.royal[side] = d.royal; this.add(side, d.royal, 1); }
      if (d.apex && GUARDIANS[d.apex as GuardianId]) this.apex[side] = d.apex as GuardianId;
    }
    this.add('you', this.cards.you[0], K(this.cards.you[0]).group, false, true); this.add('foe', this.cards.foe[0], K(this.cards.foe[0]).group, false, true);
    this.nextRound();
  }
  rnd() { let x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.seed = x >>> 0; return this.seed / 4294967296; }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.rnd() * a.length)]; }
  private say(e: ArenaEvent) { this.events.push(e); }
  add(side: Side, kind: string, n: number, weak = false, lead = false) { for (let i = 0; i < n; i++) this.roster[side].push({ rid: this.nextId++, kind, weak, regenUsed: false, lead: lead && i === 0 }); }
  /** One heart left on either side: every card brings half as many again. */
  get showdown() { return this.hearts.you === 1 || this.hearts.foe === 1; }
  /** How many creatures a card adds right now. */
  size(kind: string, side?: Side) { return Math.ceil(K(kind).group * (this.showdown ? 1.5 : 1)) + (side && this.boost(side) === 'more' && !this.taken.some((t) => t.side === side && kindOf(t.card)) ? 1 : 0); }
  /** The boost of a side's Royal, while it has not fallen. */
  boost(side: Side): RoyalBoost | null { const id = this.royal[side]; return id && this.roster[side].some((r) => r.kind === id) ? ROYALS[id].royal! : null; }
  /** A side's Royal on the floor. */
  royalUnit(side: Side) { const id = this.royal[side]; return id ? this.units.find((u) => u.side === side && u.kind === id && u.hp > 0) ?? null : null; }
  /** Whether a side can give an order now: in a fight, with its Royal standing and the wait over. */
  canOrder(side: Side) { return this.phase === 'fight' && this.orderWait[side] <= 0 && !!this.royalUnit(side); }
  /** The Royal's command. All of the side follows it for a few seconds; then it recharges. */
  command(side: Side, order: Order) {
    if (!this.canOrder(side)) return false;
    const r = this.royalUnit(side)!; this.order[side] = order; this.orderT[side] = ROYAL.lasts; this.orderWait[side] = ROYAL.wait;
    this.say({ t: 'order', side, order, x: r.x, y: r.y }); return true;
  }
  /** The order a side gives by itself: charge while it is ahead or even, hold when behind, retreat when far behind. */
  private selfOrder(side: Side) {
    // The rival takes its time, so a player who orders at once has a small edge and one who never does is not lost.
    if (this.t < (side === 'foe' ? 5 : 1.5) || !this.canOrder(side)) return;
    const sum = (s: Side) => this.units.reduce((n, u) => n + (u.side === s && u.hp > 0 ? u.hp : 0), 0), mine = sum(side), share = mine / Math.max(1, mine + sum(other(side)));
    this.command(side, share < 0.36 ? 'retreat' : share < 0.46 ? 'hold' : 'charge');
  }
  /** Three cards drawn at random from the side's deck. Later picks of a round may hold one power-up. */
  offers(side: Side, i = 0) {
    const d = [...this.cards[side]], o: string[] = [];
    while (o.length < 3) o.push(d.splice(Math.floor(this.rnd() * d.length), 1)[0]);
    if (i > 0 && this.powers[side].length && this.rnd() < TUNE.powerChance) o[2] = this.pick(this.powers[side]);
    return o;
  }
  /** What one side picks this round: a comeback card for the last loser, three picks, then one for every prize pick it won. */
  plan(side: Side) {
    const s: Step[] = [];
    if (this.lastLoser === side) for (let i = 0; i < TUNE.comebackCard; i++) s.push({ offers: this.offers(side), comeback: true });
    for (let i = 0; i < PICKS; i++) s.push({ offers: this.offers(side, i), n: i + 1 });
    for (let i = 0; i < this.bonus[side]; i++) s.push({ offers: this.offers(side), prize: true });
    this.bonus[side] = 0;
    return s;
  }
  private nextRound() {
    this.round++; this.phase = 'pick'; this.left = PICK_TIME; this.power = { you: [], foe: [] }; this.taken = []; this.units = []; this.drop = null;
    if (this.lastLoser && this.lastLoser !== 'draw') this.back(this.lastLoser, TUNE.comebackReturn + Math.round(this.grave[this.lastLoser].length * TUNE.comebackShare));
    this.steps = this.plan('you'); this.foeSteps = this.plan('foe'); this.lineUp(); this.say({ t: 'round' });
  }
  /** Returns creatures from the graveyard, the toughest first. They start the next fight weak. */
  back(side: Side, n: number) {
    // An Apex comes once a match and never returns.
    const can = this.grave[side].filter((r) => !K(r.kind).apex).sort((a, b) => K(b.kind).hp - K(a.kind).hp).slice(0, n), got = can;
    this.grave[side] = this.grave[side].filter((r) => !can.includes(r));
    for (const r of got) { r.weak = true; this.roster[side].push(r); }
    if (got.length) this.say({ t: 'back', side, n: got.length });
    return got.length;
  }
  private take(side: Side, step: Step, i: number) {
    const k = step.offers[i] ?? step.offers[0]; this.taken.push({ side, card: k });
    if (kindOf(k)) { const n = this.size(k, side); this.add(side, k, n, false, true); this.say({ t: 'join', side, kind: k, n }); return; }
    const p = k as PowerId;
    if (p === 'revive') this.back(side, TUNE.reviveCount + this.labOver(side, 'revive')); else this.power[side].push(p);
    this.say({ t: 'power', side, power: p });
  }
  /** Your pick, then the rival's: back and forth. When both are done, there is time left to set the formation. Returns false when there is nothing to pick. */
  choose(i: number) {
    if (this.phase !== 'pick' || !this.steps.length) return false;
    this.take('you', this.steps.shift()!, i);
    if (this.foeSteps.length) { const s = this.foeSteps.shift()!; this.take('foe', s, this.auto('foe', s)); }
    if (!this.steps.length) { while (this.foeSteps.length) { const s = this.foeSteps.shift()!; this.take('foe', s, this.auto('foe', s)); } this.left = FORM_TIME; this.say({ t: 'formup' }); }
    this.lineUp();
    return true;
  }
  /** Sets your formation: null for rows, or three lines on your half. */
  shape(lines: Lines) { if (this.phase !== 'pick') return; this.form.you = lines; this.lineUp(); }
  /** The card a side takes when it picks by itself. */
  auto(side: Side, step: Step) {
    const R = this.roster[side], have = (k: string) => R.filter((r) => r.kind === k).length, need = R.filter((r) => K(r.kind).row === 0).length < R.length * 0.4;
    const score = step.offers.map((k) => {
      const kind = kindOf(k);
      if (!kind) return (k === 'revive' ? (this.grave[side].length >= 4 ? 3 : -5) : this.power[side].includes(k as PowerId) ? -5 : 1.2) + this.rnd();
      return (need === (kind.row === 0) ? 2 : 0) - (kind.heal && have(k) >= 4 ? 3 : 0) + this.rnd();
    });
    return score.indexOf(Math.max(...score));
  }
  /** Ends the picking and starts the fight. Picks not made are made for you. */
  fight() {
    if (this.phase !== 'pick') return;
    while (this.steps.length) this.choose(this.auto('you', this.steps[0]));
    this.lineUp(); this.phase = 'fight'; this.t = 0; this.order = { you: null, foe: null }; this.orderT = { you: 0, foe: 0 }; this.orderWait = { you: 0, foe: 0 }; this.pending = []; this.nextIn = 1; this.dropped = false; this.left = FIGHT_TIME; this.drop = null; this.say({ t: 'fight' });
    for (const side of SIDES) {
      const p = this.power[side];
      if (p.includes('quake')) { for (const u of this.units) if (u.side !== side && K(u.kind).move === 'walk') { u.hp -= Math.min(u.hp - 1, (28 + u.max * 0.12) * (1 + FORT.quake * this.labOver(side, 'quake'))); u.slowT = 2.5; } this.say({ t: 'quake', side }); }
      if (p.includes('rush')) { for (const u of this.units) if (u.side === side) u.rushT = 7 + FORT.rush * this.labOver(side, 'rush'); this.say({ t: 'rush', side }); }
      // The war banner: once a match, when the showdown begins.
      const banner = this.fort[side]?.banner ?? 0;
      if (banner > 0 && this.showdown && !this.rallied[side]) { this.rallied[side] = true; for (const u of this.units) if (u.side === side) u.rushT = Math.max(u.rushT, banner); this.say({ t: 'banner', side }); }
    }
    this.fired = !SIDES.some((side) => this.fort[side]?.towers?.length);
  }
  /** How many levels above the first a side's power-up is. */
  private labOver(side: Side, p: PowerId) { return Math.max(0, (this.fort[side]?.lab?.[p] ?? 1) - 1); }
  /** Times the usual health and harm for one creature of a side with a fortress. Leaders, Royals and Apex are as they are. */
  private might(side: Side, kind: string) { const f = this.fort[side]; return f ? f.might?.[plainId(kind)] ?? (K(kind).hero || K(kind).royal || K(kind).apex ? 1 : f.all ?? 1) : 1; }
  /** What is left of harm done to a creature that stands by its own gate. */
  private shelter(u: Unit) { const g = this.fort[u.side]?.gate ?? 0; return g > 0 && (u.side === 'you' ? u.y > (FH * 2) / 3 : u.y < FH / 3) ? 1 - Math.min(FORT.gateMost, g) : 1; }
  /** Where everyone starts. Rows by themselves: shooters and healers at the back, leaders in the middle, fighters in front. A shape or drawn lines replace the rows. */
  lineUp() {
    this.units = [];
    const spot = (r: Recruit, side: Side, x: number, y: number) => { x = Math.max(10, Math.min(FW - 10, x)); y = Math.max(MID + 24, Math.min(FH - 8, y)); this.units.push(this.unit(r, side, x, side === 'foe' ? FH - y : y)); };
    for (const side of SIDES) {
      // Leaders first, so a big army keeps its strongest on the floor and its helpers behind.
      const top = (r: Recruit) => { const k = K(r.kind); return k.hero || k.royal || k.apex ? 1 : 0; }, all = [...this.roster[side]].sort((a, b) => top(b) - top(a) || Number(!!b.lead) - Number(!!a.lead) || a.rid - b.rid), on = all.slice(0, FLOOR);
      this.bench[side] = all.slice(FLOOR);
      const cats = [0, 1, 2].map((cat) => on.filter((x) => K(x.kind).row === cat).sort((a, b) => (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : a.rid - b.rid))), lines = this.form[side];
      if (lines) { cats.forEach((list, cat) => { if (list.length) this.along(lines[cat] || lines[lines.length - 1], list, (r, x, y) => spot(r, side, x, y)); }); continue; }
      const rows: Recruit[][] = [];
      for (const cat of [2, 1, 0]) { const per = Math.max(2, Math.round((cat === 1 ? 5 : 9) / this.space)); for (let i = 0; i < cats[cat].length; i += per) rows.push(cats[cat].slice(i, i + per)); }
      const gap = Math.min(25 * this.space, (MID - 40) / Math.max(1, rows.length));
      rows.forEach((row, j) => row.forEach((r, i) => { const w = Math.min(32 * this.space * (K(r.kind).size > 1.2 ? 1.5 : 1), (FW - 30) / row.length); spot(r, side, FW / 2 + (i - (row.length - 1) / 2) * w + (j % 2 ? 6 : -6) * (row.length > 1 ? 1 : 0), FH - 16 - j * gap); }));
    }
  }
  private unit(r: Recruit, side: Side, x: number, y: number): Unit {
    const k = K(r.kind), max = k.hp * (k.hero || k.royal || k.apex ? 1 : r.lead ? LEAD.hp : HELPER.hp) * (side === 'foe' ? this.strength : 1) * this.might(side, r.kind);
    return { id: r.rid, rid: r.rid, side, kind: r.kind, x, y, hp: max * (r.weak ? TUNE.weak : 1), max, cd: this.rnd() * 0.5, lead: !!r.lead, under: false, slowT: 0, stunT: 0, poisonT: 0, poison: 0, rushT: 0, swing: 0, moving: false, face: 1, target: null, think: 0 };
  }
  /** Spreads creatures evenly along a line, in more ranks behind it when the line is full. */
  private along(line: Line, list: Recruit[], put: (r: Recruit, x: number, y: number) => void) {
    const seg: number[] = [], n = list.length; let len = 0;
    for (let i = 1; i < line.length; i++) { const d = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]); seg.push(d); len += d; }
    const at = (f: number): [number, number] => {
      let d = f * len;
      for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) { const t = seg[i] ? Math.min(1, d / seg[i]) : 0; return [line[i][0] + (line[i + 1][0] - line[i][0]) * t, line[i][1] + (line[i + 1][1] - line[i][1]) * t]; } d -= seg[i]; }
      return line[0];
    };
    const per = Math.max(1, Math.floor(len / (17 * this.space)) + 1), ranks = Math.ceil(n / per);
    list.forEach((r, i) => { const rank = Math.floor(i / per), inRank = rank === ranks - 1 ? n - rank * per : per, j = i - rank * per, [x, y] = len < 1 ? line[0] : at(inRank === 1 ? 0.5 : j / (inRank - 1)); put(r, x + (rank % 2 ? 5 : 0), y + rank * 15 * this.space); });
  }
  step(dt: number) {
    if (this.phase === 'pick') { this.left -= dt; if (this.left <= 0) this.fight(); return; }
    if (this.phase === 'rest') {
      this.left -= dt;
      if (this.left <= 0) { if (this.hearts.you <= 0 || this.hearts.foe <= 0) { this.phase = 'over'; this.over = { who: this.hearts.you > 0 ? 'you' : 'foe' }; this.say({ t: 'over' }); } else this.nextRound(); }
      return;
    }
    if (this.phase !== 'fight') return;
    this.t += dt; this.left -= dt;
    if (!this.drop && !this.dropped && this.t >= 2.5) { this.dropped = true; this.drop = { x: FW / 2, y: MID, type: this.round % 2 ? 'card' : 'pick' }; this.say({ t: 'drop' }); }
    const ramp = 1 + Math.max(0, this.t - TUNE.rampFrom) * TUNE.ramp, U = this.units;
    const R = { you: this.royalUnit('you'), foe: this.royalUnit('foe') }, B = { you: R.you ? K(R.you.kind).royal! : null, foe: R.foe ? K(R.foe.kind).royal! : null };
    const near = (u: Unit, r: Unit | null) => !!r && Math.abs(u.x - r.x) < ROYAL.reach && Math.abs(u.y - r.y) < ROYAL.reach && Math.hypot(u.x - r.x, u.y - r.y) < ROYAL.reach;
    for (const side of SIDES) {
      this.orderWait[side] -= dt; if (this.order[side] && ((this.orderT[side] -= dt) <= 0 || !R[side])) this.order[side] = null;
      if (this.selfOrders[side]) this.selfOrder(side);
      if (this.apex[side] && !this.apexCame[side] && this.charge[side] >= APEX.need && this.t > 1) this.arrive(side);
    }
    // The fortress towers shoot once a round, after the prize has dropped. Their harm goes the way of all harm,
    // and a tower never takes a side's last creature.
    if (!this.fired && this.t >= FORT.fireAt) {
      this.fired = true;
      for (const side of SIDES) (this.fort[side]?.towers ?? []).forEach((tower, i) => {
        const foes = U.filter((v) => v.side !== side && v.hp > 0 && !v.under); if (!foes.length) return;
        const fx = i ? FW - 14 : 14, fy = side === 'you' ? FH - 4 : 4;
        const strike = (tg: Unit) => {
          const alone = U.filter((v) => v.side === tg.side && v.hp > 0).length < 2;
          const harm = Math.min(alone ? tg.hp - 1 : tg.hp, tower.harm * (side === 'foe' ? this.strength : 1) * (this.order[tg.side] === 'hold' ? ROYAL.hold.harm : this.order[tg.side] === 'retreat' ? ROYAL.retreat.harm : 1) * (B[tg.side] === 'guard' && near(tg, R[tg.side]) ? ROYAL.guard : 1) * this.shelter(tg));
          tg.hp -= harm; this.charge[tg.side] += harm; this.charge[side] += harm * 0.5;
          if (tg.hp <= 0) this.say({ t: 'die', x: tg.x, y: tg.y, side: tg.side, kind: tg.kind, stays: this.stays(tg) });
        };
        if (tower.kind === 'thorn') { const tg = foes.reduce((a, b) => (b.hp > a.hp ? b : a)); this.say({ t: 'tower', side, kind: 'thorn', x: tg.x, y: tg.y, fx, fy }); strike(tg); return; }
        const close = (a: Unit) => foes.filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < FORT.splash), mid = foes.reduce((a, b) => (close(b).length > close(a).length ? b : a));
        this.say({ t: 'tower', side, kind: 'acid', x: mid.x, y: mid.y, fx, fy });
        for (const tg of close(mid).sort((a, b) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(b.x - mid.x, b.y - mid.y)).slice(0, FORT.most)) strike(tg);
      });
    }
    for (const p of this.pending) if ((p.t -= dt) <= 0) this.move(p.side, p.id);
    if (this.pending.length) this.pending = this.pending.filter((p) => p.t > 0);
    for (const u of U) {
      if (u.hp <= 0) continue;
      const k = K(u.kind), mine = this.order[u.side], webbed = B[other(u.side)] === 'web' && near(u, R[other(u.side)]);
      if (u.poisonT > 0) { u.poisonT -= dt; u.hp -= u.poison * dt; if (u.hp <= 0) { this.say({ t: 'die', x: u.x, y: u.y, side: u.side, kind: u.kind, stays: this.stays(u) }); continue; } }
      if (mine === 'retreat' && !k.royal) u.hp = Math.min(u.max, u.hp + u.max * ROYAL.retreat.heal * dt);
      if ((u.stunT -= dt) > 0) { u.moving = false; continue; }
      const quick = (mine === 'charge' ? ROYAL.charge.strike : 1) * (webbed ? ROYAL.webStrike : 1) * (B[u.side] === 'swift' && k.move === 'fly' && near(u, R[u.side]) ? ROYAL.swift : 1);
      u.cd -= dt * (u.rushT > 0 ? 1.4 : 1) * quick; u.swing = Math.max(0, u.swing - dt); u.slowT -= dt; u.rushT -= dt; u.think -= dt;
      if (u.think <= 0 || !u.target || u.target.hp <= 0 || (u.target.under && u.target.side !== u.side)) { u.think = 0.3 + this.rnd() * 0.2; u.target = this.aim(u, k); if (k.move === 'dig' && this.t < 0.2) u.under = true; }
      const tg = u.target; if (!tg) { u.moving = false; continue; }
      // Retreat: those who fight up close fall back towards their own edge; shooters and healers keep working.
      if (mine === 'retreat' && k.range < 30 && !k.royal) { const home = u.side === 'you' ? FH - 30 : 30; if (Math.abs(u.y - home) > 4) { u.y += Math.sign(home - u.y) * k.speed * 1.2 * dt; u.moving = true; u.face = u.side === 'you' ? -1 : 1; } else u.moving = false; continue; }
      const dx = tg.x - u.x, dy = tg.y - u.y, d = Math.hypot(dx, dy) || 1, reach = k.range < 30 ? (k.range + (K(tg.kind).size > 1.2 ? 6 : 0)) * this.space : k.range;
      if (d > reach && mine === 'hold') { u.moving = false; continue; }
      if (d > reach) { const v = k.speed * (mine === 'charge' ? ROYAL.charge.move : 1) * (webbed ? ROYAL.webMove : 1) * (u.slowT > 0 ? 0.55 : 1) * (u.rushT > 0 ? 1.35 : 1) * (u.under ? 1.5 : 1) * dt; u.x += (dx / d) * v; u.y += (dy / d) * v; u.moving = true; if (Math.abs(dx) > 2) u.face = dx > 0 ? 1 : -1; continue; }
      u.moving = false;
      if (u.under) { u.under = false; u.cd = 0.25; this.say({ t: 'rise', x: u.x, y: u.y }); }
      if (u.cd > 0) continue;
      u.cd = k.cd; u.swing = 0.4; if (Math.abs(dx) > 2) u.face = dx > 0 ? 1 : -1;
      if (k.heal) { tg.hp = Math.min(tg.max, tg.hp + k.heal); this.say({ t: 'heal', x: tg.x, y: tg.y }); continue; }
      const harm = k.dmg * ramp * (u.lead ? LEAD.dmg : 1) * (u.side === 'foe' ? this.strength : 1) * (this.order[tg.side] === 'hold' ? ROYAL.hold.harm : this.order[tg.side] === 'retreat' ? ROYAL.retreat.harm : 1) * (B[tg.side] === 'guard' && near(tg, R[tg.side]) ? ROYAL.guard : 1) * this.shelter(tg) * this.might(u.side, u.kind);
      tg.hp -= harm; this.charge[tg.side] += harm; this.charge[u.side] += harm * 0.5; if (k.slow) tg.slowT = k.slow;
      this.say({ t: k.shot ? 'shot' : 'hit', x: tg.x, y: tg.y, fx: u.x, fy: u.y, side: u.side, kind: u.kind, hero: !!k.hero });
      if (tg.hp <= 0) this.say({ t: 'die', x: tg.x, y: tg.y, side: tg.side, kind: tg.kind, stays: this.stays(tg) });
    }
    // Keep creatures from standing inside each other.
    for (let i = 0; i < U.length; i++) {
      const a = U[i]; if (a.hp <= 0 || a.under) continue; const sa = K(a.kind).size;
      for (let j = i + 1; j < U.length; j++) {
        const b = U[j]; if (b.hp <= 0 || b.under) continue;
        const dx = b.x - a.x, dy = b.y - a.y, min = 4.5 * (sa + K(b.kind).size) * this.space;
        if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
        const d = Math.hypot(dx, dy) || 0.01; if (d >= min) continue;
        const p = ((min - d) / d) * 0.25; a.x -= dx * p; a.y -= dy * p; b.x += dx * p; b.y += dy * p;
      }
    }
    for (const u of U) { u.x = Math.max(8, Math.min(FW - 8, u.x)); u.y = Math.max(8, Math.min(FH - 8, u.y)); }
    if (this.drop) for (const u of U) if (u.hp > 0 && !u.under && Math.hypot(u.x - this.drop.x, u.y - this.drop.y) < 14) {
      const d = this.drop; this.drop = null;
      if (d.type === 'card') { const c = this.pick(PRIZES); if (u.side === 'you') this.prizes.push(c); this.say({ t: 'prize', side: u.side, card: c }); } else { this.bonus[u.side]++; this.say({ t: 'prize', side: u.side }); }
      break;
    }
    const dead = U.filter((u) => u.hp <= 0);
    if (dead.length) { this.units = U.filter((u) => u.hp > 0); for (const u of dead) this.bury(u); }
    // Those waiting step in from the back edge as room opens on the floor.
    this.nextIn -= dt;
    if (this.nextIn <= 0) for (const side of SIDES) if (this.bench[side].length && this.units.filter((u) => u.side === side).length < FLOOR) {
      const r = this.bench[side].shift()!, u = this.unit(r, side, 30 + this.rnd() * (FW - 60), side === 'you' ? FH - 10 : 10);
      this.units.push(u); this.nextIn = 0.5; this.say({ t: 'enter', x: u.x, y: u.y, side });
    }
    const a = this.units.some((u) => u.side === 'you'), b = this.units.some((u) => u.side === 'foe');
    if (!a || !b || this.left <= 0) this.finish(a && !b ? 'you' : b && !a ? 'foe' : null);
  }
  /** The Apex walks in from its side's back edge. Its move follows a moment later. */
  private arrive(side: Side) {
    const id = this.apex[side] as GuardianId, kind = APEX_ID + id; this.apexCame[side] = true;
    const r: Recruit = { rid: this.nextId++, kind, weak: false, regenUsed: false }; this.roster[side].push(r);
    const u = this.unit(r, side, FW / 2, side === 'you' ? FH - 12 : 12); this.units.push(u); u.stunT = APEX.wind;
    this.pending.push({ side, id, t: APEX.wind }); this.say({ t: 'apex', side, id, x: u.x, y: u.y });
  }
  /** The Apex's one huge move. */
  private move(side: Side, id: GuardianId) {
    const g = GUARDIANS[id], foes = this.units.filter((u) => u.side !== side && u.hp > 0), own = this.units.filter((u) => u.side === side && u.hp > 0), away = side === 'you' ? -1 : 1;
    for (const u of foes) {
      if (g.damage) { u.hp -= Math.min(u.hp - 1, g.damage * APEX.damage); }
      if (g.stun) u.stunT = Math.max(u.stunT, g.stun * APEX.stun);
      if (g.slow) { u.slowT = Math.max(u.slowT, g.slow); u.stunT = Math.max(u.stunT, 1.5); }
      if (g.push) { u.y = Math.max(8, Math.min(FH - 8, u.y + away * g.push * APEX.push)); u.stunT = Math.max(u.stunT, 1.2); u.under = false; }
      if (g.poison) { u.poisonT = APEX.poisonFor; u.poison = g.poison * APEX.poison; }
    }
    if (g.mends) for (const u of own) u.hp = Math.min(u.max, u.hp + u.max * g.mends * APEX.mends);
    if (g.nectar) { const before = this.roster[side].length; this.back(side, APEX.back); this.bench[side].push(...this.roster[side].slice(before)); }
    this.say({ t: 'move', side, id });
  }
  /** How the match stands for you: hearts kept, who is still with you, and the seconds fought. */
  tally(): Tally {
    return { won: this.over?.who === 'you', rounds: this.round, hearts: this.hearts.you, alive: this.roster.you.length, fallen: this.grave.you.length, leader: this.roster.you.some((r) => K(r.kind).hero), seconds: this.log.reduce((n, l) => n + l.t, 0) };
  }
  private aim(u: Unit, k: Kind) {
    let best: Unit | null = null, far = 1e9;
    if (k.heal) {
      for (const v of this.units) if (v.side === u.side && v !== u && v.hp > 0 && v.hp < v.max) { const s = v.hp / v.max + Math.hypot(v.x - u.x, v.y - u.y) / 400; if (s < far) { far = s; best = v; } }
      if (best) return best;
      for (const v of this.units) if (v.side === u.side && v !== u && v.hp > 0 && !K(v.kind).heal) { const d = Math.hypot(v.x - u.x, v.y - u.y); if (d < far) { far = d; best = v; } }
      return best;
    }
    const base = u.side === 'you' ? 0 : FH;
    for (const v of this.units) if (v.side !== u.side && v.hp > 0 && !v.under) {
      // Diggers go for whoever stands furthest back, flyers for the back row.
      const d = u.under ? Math.abs(v.y - base) + Math.abs(v.x - u.x) * 0.3 : Math.hypot(v.x - u.x, v.y - u.y) + (k.move === 'fly' && K(v.kind).row !== 2 ? 110 : 0);
      if (d < far) { far = d; best = v; }
    }
    return best;
  }
  private stays(u: Unit) { const r = this.roster[u.side].find((x) => x.rid === u.rid); return !!(r && K(r.kind).regen && !r.regenUsed); }
  /** A fallen creature goes to its side's graveyard, unless it can still regenerate. */
  private bury(u: Unit) {
    const R = this.roster[u.side], i = R.findIndex((r) => r.rid === u.rid); if (i < 0) return;
    const r = R[i];
    if (K(r.kind).regen && !r.regenUsed) { r.regenUsed = true; r.weak = true; r.fell = true; return; }
    R.splice(i, 1); r.weak = false; this.grave[u.side].push(r);
  }
  private finish(who: Side | 'draw' | null) {
    if (!who) { const sum = (s: Side) => this.units.filter((u) => u.side === s).reduce((n, u) => n + u.hp, 0), a = sum('you'), b = sum('foe'); who = a > b * 1.03 ? 'you' : b > a * 1.03 ? 'foe' : 'draw'; }
    for (const s of SIDES) { this.roster[s] = this.roster[s].filter((r) => !K(r.kind).apex); this.grave[s] = this.grave[s].filter((r) => !K(r.kind).apex); for (const r of this.roster[s]) { if (!r.fell) r.weak = false; r.fell = false; } }
    this.phase = 'rest'; this.left = 3.2; this.lastLoser = who === 'draw' ? 'draw' : other(who);
    if (who !== 'draw') this.hearts[other(who)]--;
    this.log.push({ round: this.round, who, t: this.t, you: this.roster.you.length, foe: this.roster.foe.length }); this.say({ t: 'end', who });
  }
}
