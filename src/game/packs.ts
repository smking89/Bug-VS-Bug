// How a pack is filled. Real packs are filled by the server with these same first numbers
// (scripts/make-server-cards.mjs); this copy fills the test packs, which never leave the device.
export type Rarity = 'N' | 'R' | 'SR' | 'SSR' | 'UR';
export type Finish = 'normal' | 'foil' | 'full' | 'glass';
export type PackId = 'mini' | 'booster' | 'jumbo' | 'box';
export interface Creature { id: string; name: string; rarity: Rarity }
export interface Card { id: number; creature: string; rarity: Rarity; finish: Finish; stage: number; training: number; tradable: boolean; fresh?: boolean; copy?: number }
export interface Opened { packs: { cards: Card[]; god: boolean; best: Rarity }[]; luckIn: number }
export const RANK: Rarity[] = ['N', 'R', 'SR', 'SSR', 'UR'];

type Slot = 'common' | 'good' | 'last' | 'god';
const SLOTS: Record<PackId, Slot[]> = {
  mini: ['common', 'common', 'good'],
  booster: ['common', 'common', 'common', 'good', 'last'],
  jumbo: ['common', 'common', 'common', 'common', 'common', 'common', 'good', 'good', 'good', 'last'],
  box: ['common', 'common', 'common', 'good', 'last'],
};
const ODDS: Record<Slot, [Rarity, number][]> = {
  common: [['N', 100]],
  good: [['R', 80], ['SR', 17], ['SSR', 2.5], ['UR', 0.5]],
  last: [['R', 60], ['SR', 28], ['SSR', 10], ['UR', 2]],
  god: [['SSR', 80], ['UR', 20]],
};
const FINISH_ODDS: [Finish, number][] = [['foil', 60], ['full', 30], ['glass', 10]];
const GOD_PERCENT = 0.1, SPECIAL_PERCENT = 2.5;

function pick<V>(odds: [V, number][], dice: () => number) {
  let at = dice() * odds.reduce((n, [, p]) => n + p, 0);
  for (const [v, p] of odds) { at -= p; if (at < 0) return v; }
  return odds[odds.length - 1][0];
}

/** Opens one pack (ten for a box) by the pack rules. `force` makes the first pack a God Pack or puts a UR in it. */
export function roll(pack: PackId, POOL: Creature[], owned: Card[], dice: () => number = Math.random, force?: 'god' | 'UR'): Opened {
  const count: Record<string, number> = {};
  for (const c of owned) count[c.creature] = (count[c.creature] ?? 0) + 1;
  let id = owned.reduce((n, c) => Math.max(n, c.id), 0);
  const packs = Array.from({ length: pack === 'box' ? 10 : 1 }, (_, n) => {
    const god = (n === 0 && force === 'god') || dice() * 100 < GOD_PERCENT;
    const taken = new Set<string>();
    const cards = SLOTS[pack].map((slot, i, slots): Card => {
      let rarity = n === 0 && force === 'UR' && i === slots.length - 1 ? 'UR' : pick(ODDS[god ? 'god' : slot], dice);
      // No creature twice in a pack: when a rarity runs out, the next one down is used.
      let from = POOL.filter((c) => c.rarity === rarity && !taken.has(c.id));
      while (!from.length && RANK.indexOf(rarity) > 0) { rarity = RANK[RANK.indexOf(rarity) - 1]; from = POOL.filter((c) => c.rarity === rarity && !taken.has(c.id)); }
      const creature = (from.length ? from : POOL)[Math.floor(dice() * (from.length || POOL.length))];
      taken.add(creature.id);
      const finish = dice() * 100 < SPECIAL_PERCENT ? pick(FINISH_ODDS, dice) : 'normal';
      const copy = (count[creature.id] = (count[creature.id] ?? 0) + 1);
      return { id: ++id, creature: creature.id, rarity: creature.rarity, finish, stage: 1, training: 0, tradable: false, fresh: copy === 1, copy };
    }).sort((a, b) => RANK.indexOf(a.rarity) - RANK.indexOf(b.rarity));
    return { cards, god, best: cards[cards.length - 1].rarity };
  });
  return { packs, luckIn: 0 };
}
