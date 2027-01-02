// What the player has put in the card binders. Kept on this device under a key of its own, apart from the
// save and from the cards themselves, which live on the server: the binder only remembers which pockets are
// filled and which pages have paid their prize. The rules are in game/book.ts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { CARDS } from './art';
import { type Binder, booksOf, cleanBinder, ownedOf, place } from './game/book';
import { getOnline } from './online/account';
import { getThings } from './testkit';

const KEY = 'rumble-kingdom-book';
/** Every book, from the cards that are painted. */
export const LIBRARY = booksOf(CARDS);
let binder: Binder = { placed: [], paid: [] };
const heard = new Set<() => void>();
function set(next: Binder) { binder = next; heard.forEach((l) => l()); AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {}); }
export async function loadBinder() {
  try { const raw = await AsyncStorage.getItem(KEY); if (raw) { binder = cleanBinder(JSON.parse(raw), LIBRARY); heard.forEach((l) => l()); } } catch { /* Nothing stored yet. */ }
}
export const getBinder = () => binder;
export const useBinder = () => useSyncExternalStore((l) => { heard.add(l); return () => { heard.delete(l); }; }, getBinder, getBinder);
/** The player's cards: the account's, and the test cards of a test build. */
export const heldCards = () => [...getOnline().cards, ...getThings().cards];
/** Puts a card in its pocket. The caller pays the coins it returns, with the reward show. */
export function placeCard(key: string) {
  const done = place(LIBRARY, ownedOf(heldCards()), binder, key);
  if (done) set(done.binder);
  return done;
}
