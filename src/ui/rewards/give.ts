// The one way to reward a player with a show:
//   giveRewards([{ type: 'coins', n: 120 }, { type: 'crystals', n: 3 }, { type: 'pack', kind: 'booster' }])
// Coins and Crystals are paid here, at once, so nothing is lost if the show is skipped or the game is closed.
// Nectar, packs and cards are only shown: whoever hands them out (the battle, the server) keeps its own count.
import { CRYSTALS_ON } from '../../game/decks';
import { addCoins, addCrystals, getSave } from '../../save';
import type { Currency, Reward } from './show';

export type { Reward };
export interface Given {
  list: Reward[];
  /** Where it bursts from, in the stage's own units. Left out: the middle of the screen. */
  from?: { x: number; y: number };
  /** A longer show, for the end of a battle. */
  big: boolean;
  before: Partial<Record<Currency, number>>;
}
const waiting: Given[] = [];
const heard = new Set<() => void>();
/** No more than this wait their turn; a player who earns faster still gets paid, only without the show. */
const MOST = 4;

export function giveRewards(list: Reward[], how: { from?: { x: number; y: number }; big?: boolean; /** The Nectar total before this, when Nectar is among the rewards. */ nectar?: number } = {}) {
  const shown = list.filter((r) => (r.type === 'crystals' ? CRYSTALS_ON : true));
  const before = { coins: getSave().coins, crystals: getSave().crystals, nectar: how.nectar ?? 0 };
  for (const r of shown) { if (r.type === 'coins') addCoins(r.n); else if (r.type === 'crystals') addCrystals(r.n); }
  if (!shown.length || waiting.length >= MOST) return;
  waiting.push({ list: shown, from: how.from, big: !!how.big, before });
  heard.forEach((l) => l());
}
/** For the screen that plays the shows (Rewards.tsx). */
export const nextGiven = () => waiting.shift();
export const onGiven = (l: () => void) => { heard.add(l); return () => { heard.delete(l); }; };
