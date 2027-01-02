// Test cards and packs: for trying out pack opening and cards without the server. They live on this device
// only, under a key of their own, apart from the cards a player really owns: they can't be traded, they are
// never sent to the server, and store builds never show the buttons that make them (TEST_TOOLS).
// The odds are the same as the server's first numbers (scripts/make-server-cards.mjs).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { CARDS } from './art';
import type { Card, Finish, Opened, Rarity } from './online/account';
import { type PackId, RANK, roll } from './game/packs';
export type { PackId };

export const PACK_IDS: PackId[] = ['mini', 'booster', 'jumbo', 'box'];
export interface TestThings { packs: Record<PackId, number>; cards: Card[] }

const KEY = 'rumble-kingdom-test-things';
const NONE: TestThings = { packs: { mini: 0, booster: 0, jumbo: 0, box: 0 }, cards: [] };
const FINISHES: Finish[] = ['normal', 'foil', 'full', 'glass'];
const MOST_CARDS = 5000, MOST_PACKS = 9999;

/** The creatures packs can hold: every painted first form that is not a hybrid. */
export const POOL: { id: string; name: string; rarity: Rarity }[] = CARDS.filter((c) => c.stage === 1 && c.kind !== 'hybrid').map((c) => ({ id: c.id, name: c.name, rarity: c.rarity as Rarity }));
/** Every creature with a card, hybrids too: what "give a card" offers. */
export const ALL: { id: string; name: string; rarity: Rarity }[] = CARDS.filter((c) => c.stage === 1).map((c) => ({ id: c.id, name: c.name, rarity: c.rarity as Rarity }));

let things: TestThings = NONE;
const heard = new Set<() => void>();
const whole = (n: unknown, most: number) => (typeof n === 'number' && n > 0 ? Math.min(most, Math.floor(n)) : 0);
/** Whatever was stored, made safe to use. */
export function cleanThings(raw: unknown): TestThings {
  const from = (raw && typeof raw === 'object' ? raw : {}) as Partial<TestThings>, packs = (from.packs && typeof from.packs === 'object' ? from.packs : {}) as Record<string, unknown>;
  const known = new Set(ALL.map((c) => c.id));
  const cards = (Array.isArray(from.cards) ? from.cards : []).filter((c): c is Card => !!c && typeof c === 'object' && known.has(c.creature) && RANK.includes(c.rarity) && FINISHES.includes(c.finish)).slice(0, MOST_CARDS)
    .map((c, i) => ({ id: i + 1, creature: c.creature, rarity: c.rarity, finish: c.finish, stage: 1, training: 0, tradable: false }));
  return { packs: { mini: whole(packs.mini, MOST_PACKS), booster: whole(packs.booster, MOST_PACKS), jumbo: whole(packs.jumbo, MOST_PACKS), box: whole(packs.box, MOST_PACKS) }, cards };
}
function set(next: TestThings) {
  things = next;
  heard.forEach((l) => l());
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}
export async function loadThings() {
  try { const raw = await AsyncStorage.getItem(KEY); if (raw) { things = cleanThings(JSON.parse(raw)); heard.forEach((l) => l()); } } catch { /* Nothing stored yet. */ }
}
export const getThings = () => things;
export const useThings = () => useSyncExternalStore((l) => { heard.add(l); return () => { heard.delete(l); }; }, getThings, getThings);

export const givePacks = (pack: PackId, n: number) => set({ ...things, packs: { ...things.packs, [pack]: Math.min(MOST_PACKS, things.packs[pack] + n) } });
export function giveCards(creatures: string[], finish: Finish = 'normal') {
  let id = things.cards.reduce((n, c) => Math.max(n, c.id), 0);
  const more = creatures.flatMap((creature): Card[] => { const c = ALL.find((a) => a.id === creature); return c ? [{ id: ++id, creature, rarity: c.rarity, finish, stage: 1, training: 0, tradable: false }] : []; });
  set({ ...things, cards: [...things.cards, ...more].slice(-MOST_CARDS) });
}
/** Opens a test pack, if there is one, and keeps its cards with the test cards. */
export function openTestPack(pack: PackId, force?: 'god' | 'UR'): Opened | null {
  if (!things.packs[pack]) return null;
  const opened = roll(pack, POOL, things.cards, Math.random, force);
  set({ packs: { ...things.packs, [pack]: things.packs[pack] - 1 }, cards: [...things.cards, ...opened.packs.flatMap((p) => p.cards)].slice(-MOST_CARDS) });
  return opened;
}
export const clearThings = () => set(NONE);
