// Decks for the arena duel: what a deck holds, how it is checked, and the starter decks.
// No screen code here. The deck screen is src/ui/deck/DeckScreen.tsx; the duel (src/ui/arena) takes a Deck as it is.
//
// NOT CONFIRMED by koba, so each is one line to change: the deck size (6 + Royal + Apex + 3), the group sizes,
// which creatures regrow, the two return power-ups, the starter decks, and Crystals (CRYSTALS_ON).
import { GUARDIAN_IDS, type GuardianId, POWER_IDS, type PowerId, POWERS, UNITS, type UnitId } from './data';

export type Rarity = 'N' | 'R' | 'SR' | 'SSR' | 'UR';
/** Where the groups stand when a round starts: by themselves (null), a named shape, or three drawn lines
 *  (front, middle, back) of [x, y] points, x from 0 to 1 left to right, y from 0 at the middle line to 1 at the back edge. */
export type Formation = null | 'wedge' | 'pincer' | [number, number][][];
export interface Deck {
  name: string;
  /** Six first-form creatures. '' is an empty slot. */
  creatures: string[];
  /** The Royal that leads, '' for none. */
  royal: string;
  /** The Apex Guardian, '' for none. */
  apex: string;
  /** Three power-ups. '' is an empty slot. */
  powerups: string[];
  formation: Formation;
}

export const DECK_CREATURES = 6, DECK_POWERUPS = 3, DECKS_MAX = 6, DECK_NAME_MAX = 16;
/** How many of a creature one card puts on the board: one larger leader and the rest helpers. The same numbers as
 *  GROUP in game/arena.ts. Royals and Apex are always one. */
export const GROUP: Record<Rarity, number> = { N: 3, R: 3, SR: 2, SSR: 2, UR: 1 };
/** Whether the deck screen shows how many helpers a card brings. */
export const GROUPS_SHOWN = true;
export const groupOf = (rarity: string) => GROUP[rarity as Rarity] ?? 1;
/** Creatures whose group differs from their rarity's. Until the arena is in main these copy kindOf(id).group in
 *  game/arena.ts; after that, read the number from there. */
export const OWN_GROUP: Record<string, number> = { 'rhino-beetle': 2, 'digger-cricket': 2, 'nectar-firefly': 2, jadehorn: 1, emberfang: 1 };
/** Everyone a creature's card puts on the floor, leader included. */
export const groupFor = (id: string, rarity: string) => OWN_GROUP[id] ?? groupOf(rarity);

/** Royals are painted as creatures but have no cards or rules yet, so the slot stays optional. */
export const ROYALS: Record<string, { name: string; blurb: string }> = {
  'royal-ant': { name: 'Ant Queen', blurb: 'Leads from the back. Her groups arrive one larger.' },
  'royal-bee': { name: 'Bee Queen', blurb: 'Leads from the back. Flyers near her strike faster.' },
  'royal-beetle': { name: 'Beetle King', blurb: 'Leads from the back. Shields near him take less harm.' },
  'royal-spider': { name: 'Spider Queen', blurb: 'Leads from the back. Rivals near her are slowed.' },
};
export const ROYAL_IDS = Object.keys(ROYALS);

/** Power-ups only the arena has: they bring fallen groups back from the graveyard. */
export const RETURNS: Record<string, { name: string; blurb: string }> = {
  'grave-call': { name: 'Grave Call', blurb: 'Your last fallen group climbs out of the graveyard.' },
  'last-stand': { name: 'Last Stand', blurb: 'The next group of yours that falls gets up once.' },
};
/** What a deck's power-up slots take: the wave game's power-ups (not the unpainted wizard) and the two returns. */
export const DECK_POWERS: string[] = [...POWER_IDS.filter((id) => id !== 'wizard'), ...Object.keys(RETURNS)];
export const deckPower = (id: string) => RETURNS[id] ?? (Object.hasOwn(POWERS, id) ? { name: POWERS[id as PowerId].name, blurb: POWERS[id as PowerId].blurb[0] } : null);

/** Creatures that come back from the graveyard by themselves, once a match. */
export const REGROWS: string[] = ['toxic-caterpillar', 'glow-grub', 'pebble-pillbug', 'blight-roach', 'mire-leech', 'eclipse-moth'];
export const regrows = (id: string) => REGROWS.includes(id);

/** A rare earned currency. Off: nothing shows it, nothing pays it, and saves keep 0. */
export const CRYSTALS_ON = true;

const isCreature = (id: unknown): id is UnitId => typeof id === 'string' && Object.hasOwn(UNITS, id);
const isApex = (id: unknown): id is GuardianId => GUARDIAN_IDS.includes(id as GuardianId);
export const emptyDeck = (name: string): Deck => ({ name, creatures: Array(DECK_CREATURES).fill(''), royal: '', apex: '', powerups: Array(DECK_POWERUPS).fill(''), formation: null });

export interface Starter { name: string; says: string; creatures: string[]; royal: string; apex: string; powerups: string[] }
export const STARTER_DECKS: Starter[] = [
  { name: 'Swarm', says: 'Many small groups that flood the arena.', creatures: ['ant-swarm', 'spitter', 'digger-cricket', 'toxic-caterpillar', 'glow-grub', 'ladybug-medic'], royal: 'royal-ant', apex: 'moss', powerups: ['nectar-rush', 'mutiny', 'grave-call'] },
  { name: 'Sky', says: 'Fast flyers and shooters that strike from far away.', creatures: ['needle-mosquito', 'volt-dragonfly', 'leaf-archer', 'frost-moth', 'gale-cicada', 'eclipse-moth'], royal: 'royal-bee', apex: 'gale', powerups: ['shockwave', 'all-directions', 'last-stand'] },
  { name: 'Stone Wall', says: 'Thick shells in front, big guns behind.', creatures: ['rhino-beetle', 'pebble-pillbug', 'steel-stag', 'thorn-cannon', 'boulder-dung', 'mire-leech'], royal: 'royal-beetle', apex: 'steel', powerups: ['earthquake', 'nuke', 'grave-call'] },
];
export const deckFrom = (s: Starter, name = s.name): Deck => ({ name, creatures: [...s.creatures], royal: s.royal, apex: s.apex, powerups: [...s.powerups], formation: null });

/** Ready for a duel: six creatures, an Apex and three power-ups. The Royal is optional until Royals have rules. */
export const deckReady = (d: Deck) => d.creatures.every(Boolean) && !!d.apex && d.powerups.every(Boolean);

/** What the helper under a deck says, most pressing first. Nothing when the deck is sound. */
export function deckNotes(d: Deck): string[] {
  const notes: string[] = [], have = d.creatures.filter(isCreature), roles = have.map((id) => UNITS[id].role);
  const empty = d.creatures.filter((c) => !c).length + d.powerups.filter((p) => !p).length;
  if (empty) notes.push(`${empty} empty slot${empty > 1 ? 's' : ''}`);
  if (!d.apex) notes.push('No Apex');
  if (!d.royal) notes.push('No Royal');
  if (have.length >= 3) {
    if (!roles.includes('Tank')) notes.push('No shield in front');
    if (!roles.some((r) => r === 'Shooter' || r === 'Artillery' || r === 'Sniper')) notes.push('No shooter');
    if (!roles.includes('Healer')) notes.push('No healer');
    if (!have.some(regrows) && !d.powerups.some((p) => Object.hasOwn(RETURNS, p))) notes.push('Nothing comes back');
  }
  return notes;
}

/** What is in a slot, '' when empty. */
export const inSlot = (d: Deck, s: Slot) => (s.kind === 'royal' ? d.royal : s.kind === 'apex' ? d.apex : s.kind === 'creature' ? d.creatures[s.i] : d.powerups[s.i]) ?? '';
/** Puts a card in a slot. A creature or power-up already in the deck changes places instead of doubling. */
/** A place in a deck. `i` counts the creature and power-up slots; the Royal and the Apex have one each. */
export interface Slot { kind: 'creature' | 'powerup' | 'royal' | 'apex'; i: number }
export function put(d: Deck, slot: Slot, id: string): Deck {
  if (slot.kind === 'royal') return { ...d, royal: id };
  if (slot.kind === 'apex') return { ...d, apex: id };
  const key = slot.kind === 'creature' ? 'creatures' : 'powerups', list = [...d[key]], was = id ? list.indexOf(id) : -1;
  if (was >= 0) list[was] = list[slot.i];
  list[slot.i] = id;
  return { ...d, [key]: list };
}
/** The first empty slot a card of this kind could go in, or -1. */
export const firstEmpty = (d: Deck, kind: 'creature' | 'powerup') => (kind === 'creature' ? d.creatures : d.powerups).indexOf('');

const lineOf = (raw: unknown) => (Array.isArray(raw) ? raw : []).filter((p): p is [number, number] => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && n >= 0 && n <= 1)).slice(0, 64).map(([x, y]): [number, number] => [x, y]);
export function cleanFormation(raw: unknown): Formation {
  if (raw === 'wedge' || raw === 'pincer') return raw;
  if (!Array.isArray(raw) || raw.length !== 3) return null;
  const lines = raw.map(lineOf);
  return lines.some((l) => l.length) ? lines : null;
}
const slots = (raw: unknown, n: number, ok: (id: unknown) => boolean) => {
  const seen = new Set<string>(), list = Array.isArray(raw) ? raw : [];
  return Array.from({ length: n }, (_, i) => { const id = list[i]; if (!ok(id) || seen.has(id)) return ''; seen.add(id); return id as string; });
};
/** Whatever was stored, made safe to use. `name` cleans a deck's name the way the save cleans every name. */
export function cleanDecks(raw: unknown, name: (raw: unknown) => string): Deck[] {
  const decks: Deck[] = [];
  for (const d of (Array.isArray(raw) ? raw : []).slice(0, DECKS_MAX)) {
    if (!d || typeof d !== 'object') continue;
    decks.push({
      name: name(d.name) || `Deck ${decks.length + 1}`,
      creatures: slots(d.creatures, DECK_CREATURES, isCreature), royal: ROYAL_IDS.includes(d.royal) ? d.royal : '', apex: isApex(d.apex) ? d.apex : '',
      powerups: slots(d.powerups, DECK_POWERUPS, (id) => DECK_POWERS.includes(id as string)), formation: cleanFormation(d.formation),
    });
  }
  // A new player starts with the first starter deck and two empty ones to build in.
  return decks.length ? decks : [deckFrom(STARTER_DECKS[0]), emptyDeck('Deck 2'), emptyDeck('Deck 3')];
}

/** What AutoDeck may use: the creatures and Apex Guardians a player has cards of, and how rare each is. */
export interface Owned { creatures: string[]; apex: string[]; rarity: (id: string) => string }
const LINE: Record<string, 'front' | 'fight' | 'shoot' | 'heal' | 'help'> = {
  Tank: 'front', Brawler: 'fight', Poison: 'fight', Ambusher: 'fight', Area: 'fight', Shooter: 'shoot', Artillery: 'shoot', Sniper: 'shoot', Healer: 'heal',
};
const WORTH: Record<string, number> = { N: 1, R: 2, SR: 3.5, SSR: 5.5, UR: 8 };
/** AutoDeck: a full deck from owned cards. The shape comes first (a shield, a fighter, a shooter, a healer, then two more
 *  of the fighting kinds), rarity second, and chance makes a second press come out differently from `now`.
 *  With too few cards it fills what it can and leaves the rest empty. Name and formation are kept. */
export function autoDeck(own: Owned, now: Deck, dice: () => number = Math.random): Deck {
  const have = [...new Set(own.creatures)].filter(isCreature), apex = [...new Set(own.apex)].filter(isApex);
  // The rarer, the likelier, but never certain.
  const draw = (from: string[]) => {
    if (!from.length) return '';
    let at = dice() * from.reduce((n, id) => n + (WORTH[own.rarity(id)] ?? 1), 0);
    for (const id of from) { at -= WORTH[own.rarity(id)] ?? 1; if (at <= 0) return id; }
    return from[from.length - 1];
  };
  const any = <T,>(from: T[]) => from[Math.min(from.length - 1, Math.floor(dice() * from.length))];
  const roll = (): Deck => {
    const left = new Set<string>(have), creatures: string[] = [];
    const take = (line?: string) => { const id = draw([...left].filter((c) => !line || (LINE[UNITS[c as UnitId].role] ?? 'help') === line)); if (id) { left.delete(id); creatures.push(id); } return !!id; };
    for (const line of ['front', 'fight', 'shoot', 'heal', any(['front', 'fight', 'shoot']), any(['fight', 'shoot', 'help'])]) take(line);
    // Whatever the collection lacked is made up from the rest of it.
    while (creatures.length < DECK_CREATURES && take());
    // Something should come back from the graveyard: always one return power-up, and two others.
    const others = DECK_POWERS.filter((p) => !Object.hasOwn(RETURNS, p)), first = any(others), second = any(others.filter((p) => p !== first));
    return { name: now.name, formation: now.formation, creatures: [...creatures, ...Array(DECK_CREATURES).fill('')].slice(0, DECK_CREATURES), royal: any(ROYAL_IDS), apex: draw(apex), powerups: [first, second, any(Object.keys(RETURNS))] };
  };
  const same = (d: Deck) => [...d.creatures].sort().join() === [...now.creatures].sort().join() && d.apex === now.apex;
  let deck = roll();
  for (let i = 0; i < 12 && same(deck); i++) deck = roll();
  return deck;
}
