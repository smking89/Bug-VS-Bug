// What a pack holds once it has been opened. The server decides this (open_pack); the screen only shows it.
// The server's Card and Opened.packs (src/game/packs.ts) fit these as they are.
import type { Finish, PackId, Rarity } from '../../game/packs';

export type { Finish, Rarity };
export type PackSize = PackId;
export interface PackCard {
  /** The game's own id of the creature or Guardian, like "spitter" or "gold". */
  creature: string;
  rarity: Rarity;
  finish: Finish;
  /** The player did not own this one before. Left out when that isn't known. */
  fresh?: boolean;
  /** Which copy of it this is, counted from 1. */
  copy?: number;
  /** One of the Royals. They get a crowned reveal. Left out until their rules are in the game. */
  royal?: boolean;
}
export interface OpenedPack {
  /** Rarest last. */
  cards: PackCard[];
  /** Every card is an SSR or a UR. */
  god: boolean;
  best: Rarity;
}
export const RANK: Record<Rarity, number> = { N: 0, R: 1, SR: 2, SSR: 3, UR: 4 };
export const FINISH_WORD: Record<Finish, string> = { normal: '', foil: 'Foil', full: 'Full art', glass: 'Glass' };
