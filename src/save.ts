// What the player keeps between visits. Kept on the device; if storage is blocked the game still plays.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { LESSONS } from './game/lessons';
import { AGAIN, type Level, LEVELS } from './game/campaign';
import { cleanJourney, FRESH, type Journey } from './game/kingdoms';
import { type BoardId, BOARDS, type CoatId, COATS, type EffectId, EFFECTS, EFFECTS_ON_SALE, type SkinId, SKINS, START_COINS } from './game/shop';
import { addGear, affordable, freshName, GEAR, type Gear, isGear, type Layout, LAYOUTS_MAX, mergeGear, type Outfit, type Owned, refit, STARTER_GEAR } from './game/gear';
import { type Dressed, GEAR_SKINS, type GearSkinId } from './game/gearskins';
import { battle as passBattle, claim as passClaim, cleanPass, freshPass, type PassReward, type PassState, type Quest } from './game/pass';
import { cleanDecks, CRYSTALS_ON, type Deck, DECK_NAME_MAX, type Formation } from './game/decks';
import { battled, cleanFort, craftFort, craftGear, evolve, type FortGear, type Fortress, type FortSlot, FRESH_FORT, type LabPower, makePower, mergeFort, mount, type Spoils } from './game/fortress';
import { type BugId, GUARDIAN_IDS, type GuardianId, type Power, isSolo, POWER_SLOTS, POWERS, STARTER_GUARD, STARTER_TEAM, TEAM_SIZE, type UnitId, UNITS } from './game/data';

export interface Settings {
  /** How loud, from 0 to 1. */
  music: number; effects: number;
  quality: 'auto' | 'high' | 'medium' | 'low'; /** How far auto has stepped down. */ reached: 'high' | 'medium' | 'low';
  /** The side of the Fight button. */ hand: 'right' | 'left';
  /** Whether a bug can be carried to another tile. */ drag: boolean;
  vibration: boolean;
  /** Always upright now; kept so older saves still read. */ layout: 'wide' | 'upright';
}
const SETTINGS: Settings = { music: 1, effects: 1, quality: 'auto', reached: 'high', hand: 'right', drag: true, vibration: true, layout: 'upright' };
export interface Save {
  settings: Settings;
  team: UnitId[];
  /** What the guide calls the player. Empty until chosen. */
  name: string;
  /** How many of the first lessons are done. */
  lessons: number;
  /** The Apex Guardian of each lane, top to bottom. */
  guard: GuardianId[];
  coins: number;
  /** Power-ups from the shop that haven't been used yet. */
  powers: Power[];
  skins: SkinId[];
  /** The skin each bug wears, if any. */
  wearing: Partial<Record<BugId, SkinId>>;
  /** Skins for weapons and armor owned, and the one on each kind of item, if any. */
  gearSkins: GearSkinId[]; dressed: Dressed;
  /** Coats for the whole team, and the one worn, if any. */
  coats: CoatId[]; coat: CoatId | null;
  /** Boards and effects owned, and the one in use, if any. */
  boards: BoardId[]; board: BoardId | null;
  effects: EffectId[]; effect: EffectId | null;
  /** Weapons and armor owned, worn ones included. */
  gear: Owned;
  /** Saved teams. `layout` is the one in use; team, guard and outfit are always what it holds. */
  layouts: Layout<GuardianId>[]; layout: number;
  outfit: Outfit;
  /** The most stars won in each campaign level, in order. */
  campaign: number[];
  /** Decks for the arena duel (game/decks.ts), and the one chosen for the next fight. */
  decks: Deck[]; deck: number;
  /** The deck AutoDeck last replaced, and its place, so the player can have it back. */
  deckBefore: { i: number; deck: Deck; /** What AutoDeck made of it: pressed again on that, the first deck is still the one kept. */ made?: Deck } | null;
  /** A rare earned currency. Stays 0 while game/decks.ts has it switched off. */
  crystals: number;
  /** Where the player is on the travel map (game/kingdoms.ts). */
  journey: Journey;
  /** The Kingdom Pass: season points, levels collected, quests (game/pass.ts). */
  pass: PassState;
  /** The fortress: materials, its own gear, the Lab's power-ups, creatures' XP and forms (game/fortress.ts). */
  fortress: Fortress;
}
export const LAYOUT_NAME_MAX = 16;
export const NAME_MAX = 14;
/** Letters of any alphabet, digits, spaces and a few marks. */
export const cleanName = (raw: unknown, most = NAME_MAX) => (typeof raw === 'string' ? cut(raw.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trimStart(), most) : '');
/** At most this many letters, never half of one. */
function cut(s: string, most: number) { let out = ''; for (const c of s) { if (out.length + c.length > most) break; out += c; } return out; }
/** Is it one of ours? `in` would also say yes to "constructor". */
const knows = <T extends object>(table: T, key: unknown): key is keyof T => typeof key === 'string' && Object.hasOwn(table, key);
const KEY = 'bug-vs-bug-save';
let save: Save = { settings: SETTINGS, team: STARTER_TEAM, name: '', lessons: 0, guard: STARTER_GUARD, coins: START_COINS, powers: [], skins: [], wearing: {}, gearSkins: [], dressed: {}, coats: [], coat: null, boards: [], board: null, effects: [], effect: null, gear: STARTER_GEAR, outfit: {}, campaign: [], layout: 0, layouts: [{ name: 'Layout 1', team: STARTER_TEAM, guard: STARTER_GUARD, outfit: {} }], decks: cleanDecks(null, () => ''), deck: 0, crystals: 0 , deckBefore: null, journey: FRESH, pass: freshPass(Date.now()), fortress: FRESH_FORT };
const listeners = new Set<() => void>();

/** Drops anything a different version saved that no longer makes sense. */
export function clean(raw: unknown): Save {
  const from = (raw && typeof raw === 'object' ? raw : {}) as Partial<Save>;
  const gear: Owned = from.gear && typeof from.gear === 'object' ? Object.fromEntries(Object.entries(from.gear).filter(([g, n]) => isGear(g) && Number.isInteger(n) && n > 0).map(([g, n]) => [g, Math.min(n, 999)])) : STARTER_GEAR;
  // Saves from before layouts have one team, which becomes the first.
  const kept = (Array.isArray(from.layouts) && from.layouts.length ? from.layouts : [{ name: '', team: from.team, guard: from.guard, outfit: {} }]).slice(0, LAYOUTS_MAX);
  const layouts: Layout<GuardianId>[] = [];
  for (const l of kept) layouts.push({ name: cleanName(l?.name, LAYOUT_NAME_MAX).trim() || freshName(layouts.map((x) => x.name)), team: sixOf(l?.team), guard: fiveOf(l?.guard), outfit: affordable(Object.fromEntries(Object.entries(l?.outfit && typeof l.outfit === 'object' ? l.outfit : {}).filter(([b]) => knows(UNITS, b) || GUARDIAN_IDS.includes(b as GuardianId))), gear) });
  const layout = Number.isInteger(from.layout) && layouts[from.layout!] ? from.layout! : 0, { team, guard, outfit } = layouts[layout];
  const lessons = Number.isInteger(from.lessons) ? Math.max(0, Math.min(LESSONS.length, from.lessons!)) : 0;
  const coins = typeof from.coins === 'number' && from.coins >= 0 ? Math.floor(Math.min(from.coins, 1e9)) : START_COINS;
  const powers = (Array.isArray(from.powers) ? from.powers : []).filter((p) => p && knows(POWERS, p.id) && [1, 2, 3].includes(p.tier)).slice(0, POWER_SLOTS).map(({ id, tier, with: other }) => ({ id, tier: isSolo(id) ? 1 as const : tier, ...(knows(POWERS, other) && other !== id && !isSolo(other) && !isSolo(id) ? { with: other } : null), bought: true }));
  const skins = [...new Set(Array.isArray(from.skins) ? from.skins : [])].filter((s) => knows(SKINS, s));
  const wearing = Object.fromEntries(Object.entries((from.wearing && typeof from.wearing === 'object' ? from.wearing : {}) as Record<string, SkinId>).filter(([bug, s]) => skins.includes(s) && SKINS[s].bug === bug));
  const gearSkins = [...new Set(Array.isArray(from.gearSkins) ? from.gearSkins : [])].filter((s) => knows(GEAR_SKINS, s));
  const dressed = Object.fromEntries(Object.entries(from.dressed && typeof from.dressed === 'object' ? from.dressed : {}).filter(([k, s]) => knows(GEAR, k) && gearSkins.includes(s)));
  const coats = [...new Set(Array.isArray(from.coats) ? from.coats : [])].filter((c) => knows(COATS, c)), coat = coats.find((c) => c === from.coat) ?? null;
  const boards = [...new Set(Array.isArray(from.boards) ? from.boards : [])].filter((b) => knows(BOARDS, b)), bought = [...new Set(Array.isArray(from.effects) ? from.effects : [])].filter((e) => knows(EFFECTS, e));
  const effects = EFFECTS_ON_SALE ? bought : [], refund = EFFECTS_ON_SALE ? 0 : bought.reduce((n, e) => n + EFFECTS[e].price, 0);
  const board = boards.find((b) => b === from.board) ?? null, effect = effects.find((e) => e === from.effect) ?? null;
  const s = { ...SETTINGS, ...(from.settings && typeof from.settings === 'object' ? from.settings : {}) }, part = (n: unknown) => (typeof n === 'number' && n >= 0 && n <= 1 ? n : 1);
  const settings: Settings = {
    music: part(s.music), effects: part(s.effects), quality: ['auto', 'high', 'medium', 'low'].includes(s.quality) ? s.quality : 'auto', reached: ['high', 'medium', 'low'].includes(s.reached) ? s.reached : 'high',
    hand: s.hand === 'left' ? 'left' : 'right', drag: s.drag !== false, vibration: s.vibration !== false, layout: 'upright',
  };
  const campaign = (Array.isArray(from.campaign) ? from.campaign : []).slice(0, LEVELS.length).map((n) => ([1, 2, 3].includes(n) ? n : 0));
  const decks = cleanDecks(from.decks, (n) => cleanName(n, DECK_NAME_MAX).trim()), deck = Number.isInteger(from.deck) && decks[from.deck!] ? from.deck! : 0;
  const crystals = CRYSTALS_ON && typeof from.crystals === 'number' && from.crystals >= 0 ? Math.floor(Math.min(from.crystals, 1e9)) : 0;
  const was = from.deckBefore && typeof from.deckBefore === 'object' && Number.isInteger(from.deckBefore.i) && decks[from.deckBefore.i] && from.deckBefore.deck ? from.deckBefore : null;
  const one = (d: unknown) => cleanDecks([d], (n) => cleanName(n, DECK_NAME_MAX).trim())[0];
  const deckBefore = was ? { i: was.i, deck: one(was.deck), ...(was.made && typeof was.made === 'object' ? { made: one(was.made) } : null) } : null;
  return { fortress: cleanFort(from.fortress), pass: cleanPass(from.pass, Date.now()), journey: cleanJourney(from.journey), deckBefore, decks, deck, crystals, settings, campaign, team, name: cleanName(from.name).trim(), lessons, guard, coins: coins + refund, powers, skins, wearing, gearSkins, dressed, coats, coat, boards, board, effects, effect, gear, layouts, layout, outfit };
}
function sixOf(raw: unknown) {
  const team = [...new Set((Array.isArray(raw) ? raw : []).filter((id): id is UnitId => knows(UNITS, id)))].slice(0, TEAM_SIZE);
  for (const id of STARTER_TEAM) if (team.length < TEAM_SIZE && !team.includes(id)) team.push(id);
  return team;
}
function fiveOf(raw: unknown) {
  const guard = [...new Set((Array.isArray(raw) ? raw : []).filter((id): id is GuardianId => GUARDIAN_IDS.includes(id)))].slice(0, STARTER_GUARD.length);
  for (const id of STARTER_GUARD) if (guard.length < STARTER_GUARD.length && !guard.includes(id)) guard.push(id);
  return guard;
}

/** Keeps the best result and pays for the win. The full reward comes once. */
export function winLevel(level: Level, stars: number) {
  const first = !save.campaign[level.n - 1], coins = first ? level.reward.coins : Math.round(level.reward.coins * AGAIN), gear = first ? level.reward.gear : undefined;
  const campaign = LEVELS.map((_, i) => save.campaign[i] ?? 0);
  campaign[level.n - 1] = Math.max(campaign[level.n - 1], stars);
  updateSave({ campaign, coins: save.coins + coins, ...(gear ? { gear: addGear(save.gear, gear) } : null) });
  return { stars, coins, gear, first };
}

export async function loadSave() {
  let found: string | null = null;
  try {
    found = await AsyncStorage.getItem(KEY);
    save = clean(JSON.parse(found ?? 'null'));
    listeners.forEach((l) => l());
  } catch {
    // Start fresh, but keep what couldn't be read: the next change would write over it.
    if (found) await AsyncStorage.setItem(`${KEY}-unreadable`, found).catch(() => {});
  }
}
export function updateSave(change: Partial<Save>) {
  save = { ...save, ...change };
  // Whatever changes about the team is kept in the layout in use.
  if (change.team || change.guard || change.outfit) save.layouts = save.layouts.map((l, i) => (i === save.layout ? { ...l, team: save.team, guard: save.guard, outfit: save.outfit } : l));
  listeners.forEach((l) => l());
  try { AsyncStorage.setItem(KEY, JSON.stringify(save)).catch(() => {}); } catch { /* Kept for this visit only. */ }
}
const use = (layouts: Save['layouts'], layout: number) => { const { team, guard, outfit } = layouts[layout]; updateSave({ layouts, layout, team, guard, outfit }); };
export const pickLayout = (i: number) => { if (save.layouts[i]) use(save.layouts, i); };
/** A new layout, or a copy of one, goes to the end and into use. */
export function addLayout(copyOf?: number) {
  if (save.layouts.length >= LAYOUTS_MAX) return false;
  const names = save.layouts.map((l) => l.name), from = copyOf === undefined ? null : save.layouts[copyOf];
  use([...save.layouts, from ? { ...from, name: freshName(names, from.name.replace(/ \d+$/, '').slice(0, LAYOUT_NAME_MAX - 3)) } : { name: freshName(names), team: STARTER_TEAM, guard: STARTER_GUARD, outfit: {} }], save.layouts.length);
  return true;
}
export function removeLayout(i: number) {
  if (save.layouts.length < 2) return false;
  use(save.layouts.filter((_, k) => k !== i), Math.min(save.layout > i ? save.layout - 1 : save.layout, save.layouts.length - 2));
  return true;
}
export function renameLayout(i: number, name: string) {
  const clean = cleanName(name, LAYOUT_NAME_MAX).trim();
  if (clean) updateSave({ layouts: save.layouts.map((l, k) => (k === i ? { ...l, name: clean } : l)) });
}
export const gainGear = (g: Gear) => updateSave({ gear: addGear(save.gear, g) });
/** Two alike become one, in every layout at once. */
export function mergeOwned(g: Gear) {
  const gear = mergeGear(save.gear, g);
  if (!gear) return false;
  const layouts = save.layouts.map((l) => ({ ...l, outfit: refit(l.outfit, gear, g) }));
  updateSave({ gear, layouts, outfit: layouts[save.layout].outfit });
  return true;
}
export const addCoins = (n: number) => updateSave({ coins: Math.max(0, save.coins + n) });
export const addCrystals = (n: number) => { if (CRYSTALS_ON) updateSave({ crystals: Math.max(0, save.crystals + n) }); };
/** The deck the player takes into the next duel. */
export const chosenDeck = () => save.decks[save.deck];
export const pickDeck = (i: number) => { if (save.decks[i]) updateSave({ deck: i }); };
export const setDeck = (i: number, deck: Deck) => { if (save.decks[i]) updateSave({ decks: cleanDecks(save.decks.map((d, k) => (k === i ? deck : d)), (n) => cleanName(n, DECK_NAME_MAX).trim()) }); };
/** AutoDeck: puts a built deck in place and keeps the one it replaced, which undoAutoDeck brings back. */
export function autoDeckInto(i: number, deck: Deck) {
  const was = save.decks[i], kept = save.deckBefore;
  if (!was) return;
  // Several presses in a row keep the deck from before the first one.
  const again = kept && kept.i === i && JSON.stringify(kept.made) === JSON.stringify(was);
  setDeck(i, deck);
  updateSave({ deckBefore: { i, deck: again ? kept.deck : was, made: save.decks[i] } });
}
export function undoAutoDeck() { const was = save.deckBefore; if (was && save.decks[was.i]) { setDeck(was.i, was.deck); updateSave({ deckBefore: null }); } }
/** The arena keeps the formation a player drew with the deck it was drawn for. */
export const setFormation = (i: number, formation: Formation) => { if (save.decks[i]) setDeck(i, { ...save.decks[i], formation }); };
/** A battle of any kind ended: the Kingdom Pass counts it. Says what it earned, for whoever wants to show it. */
export function passBattled(how: { won: boolean; duel?: boolean; map?: boolean }): { gained: number; finished: Quest[]; levels: number } {
  const was = save.pass, r = passBattle(was, how, Date.now());
  updateSave({ pass: r.pass });
  return { gained: r.gained, finished: r.finished, levels: Math.floor(r.pass.points / 200) - Math.floor((was.season === r.pass.season && was.start === r.pass.start ? was.points : 0) / 200) };
}
/** Collects a reached level of the pass. Boards and coats are owned at once; coins and Crystals are paid by
 *  whoever shows them (ui/pass/collect.ts), packs stay owed until the server hands them out. */
export function passCollect(level: number): PassReward[] | null {
  const r = passClaim(save.pass, level, Date.now());
  if (!r) return null;
  const boards = [...save.boards], coats = [...save.coats];
  for (const x of r.rewards) { if (x.type === 'board' && !boards.includes(x.id)) boards.push(x.id); if (x.type === 'coat' && !coats.includes(x.id)) coats.push(x.id); }
  updateSave({ pass: r.pass, boards, coats });
  return r.rewards;
}
// The fortress. Each of these is one change with one reason, as the server will take them later.
const fortTo = (f: Fortress | null, more?: Partial<Save>) => { if (f) updateSave({ fortress: f, ...more }); return !!f; };
/** The Forge makes a weapon or a piece of armor for creatures. */
export const forgeGear = (g: Gear) => fortTo(craftGear(save.fortress, g), { gear: addGear(save.gear, g) });
export const forgeFort = (g: FortGear) => fortTo(craftFort(save.fortress, g));
export const mergeFortGear = (g: FortGear) => fortTo(mergeFort(save.fortress, g));
export const mountFort = (s: FortSlot, g: FortGear | null) => fortTo(mount(save.fortress, s, g));
export const labMake = (p: LabPower) => fortTo(makePower(save.fortress, p));
export const evolveCreature = (id: string, copies: number, forms?: number) => fortTo(evolve(save.fortress, id, copies, forms));
/** A battle ended: materials, XP for the deck's creatures, and a win for the fortress. */
export function fortBattled(how: { won: boolean; creatures: string[]; worth?: number }): Spoils {
  const r = battled(save.fortress, { ...how, roll: Math.random() });
  updateSave({ fortress: r.fort });
  return r.spoils;
}
export const getSave = () => save;
export const useSave = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, getSave, getSave);
/** For the player's account: hears every change, and puts back a save that the server kept. */
export const onSave = (heard: () => void) => { listeners.add(heard); return () => { listeners.delete(heard); }; };
export function restoreSave(raw: unknown) {
  save = clean(raw);
  listeners.forEach((l) => l());
  try { AsyncStorage.setItem(KEY, JSON.stringify(save)).catch(() => {}); } catch { /* Kept for this visit only. */ }
}
