// How a merge looks, by the rarity of the bug that comes out of it: from a small pop to a storm.
import { BURST_ART, type BurstId, CARDS } from '../art';
import type { BugId } from '../game/data';
import type { Fx } from './fx';

export type Rarity = 'N' | 'R' | 'SR' | 'SSR' | 'UR';
const ORDER: Rarity[] = ['N', 'R', 'SR', 'SSR', 'UR'];
/** A bug's rarity. The last stage counts as one step rarer. */
export const rarityOf = (id: BugId, stage: number): Rarity => {
  const own = CARDS.find((c) => c.id === id)?.rarity ?? 'N';
  return stage > 2 && own !== 'UR' ? ORDER[Math.min(3, ORDER.indexOf(own) + 1)] : own;
};

interface Show { /** Painted effects as [name, seconds after the merge, size]. */ art: [BurstId, number, number][]; bits: number; jolt: number; hold: number; dusk?: string; /** Seconds of slow motion. */ slow?: number }
const SHOW: Record<Rarity, Show> = {
  N: { art: [['merge-vortex', 0, 1.5], ['dust', 0.12, 1.3]], bits: 6, jolt: 2, hold: 40 },
  R: { art: [['merge-vortex', 0, 1.7], ['impact-gale-cicada', 0.1, 2], ['evolve', 0.14, 1.8]], bits: 10, jolt: 4, hold: 55 },
  SR: { art: [['merge-vortex', 0, 1.8], ['impact-crystal-scorpion', 0.1, 2.3], ['evolve', 0.16, 2]], bits: 14, jolt: 5, hold: 70 },
  SSR: { art: [['merge-vortex', 0, 2], ['impact-magma-beetle', 0.1, 2.6], ['radial-burst', 0.2, 2.4], ['evolve', 0.22, 2.3]], bits: 20, jolt: 8, hold: 90, dusk: '#2a1500', slow: 0.35 },
  UR: { art: [['merge-vortex', 0, 2.3], ['impact-volt-dragonfly', 0.1, 2.8], ['guardian-roar', 0.22, 2.8], ['radial-burst', 0.3, 3], ['evolve', 0.34, 2.6]], bits: 26, jolt: 13, hold: 120, dusk: '#1a0008', slow: 0.7 },
};
/** The painted effects a merge into this rarity needs. */
export const mergeArt = (rarity: Rarity): BurstId[] => { const own = `merge-${rarity.toLowerCase()}`; return own in BURST_ART ? [own as BurstId] : SHOW[rarity].art.map(([name]) => name); };
/** Everything a merge shows. A painting made for the rarity takes the place of the borrowed ones. */
export function mergeShow(rarity: Rarity, at: number, lane: number, x: number) {
  const show = SHOW[rarity], own = `merge-${rarity.toLowerCase()}`;
  const art: Show['art'] = own in BURST_ART ? [[own as BurstId, 0, 2.2]] : show.art;
  const fx: Fx[] = art.map(([name, wait, scale]) => ({ kind: 'burst', at: at + wait, lane, x, art: name, scale }));
  if (show.dusk) fx.unshift({ kind: 'dusk', at, lane, x, color: show.dusk });
  fx.push({ kind: 'bits', at: at + 0.12, lane, x, seed: at * 60, n: show.bits, of: 'gold', power: 1.1 + show.jolt * 0.04 });
  return { fx, jolt: show.jolt, hold: show.hold, slow: show.slow ?? 0 };
}
