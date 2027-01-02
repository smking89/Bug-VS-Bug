// Collecting a level of the Kingdom Pass: the save takes the reward (save.ts passCollect), then the reward show
// plays it. Coins and Crystals are paid by the show's own giveRewards; packs are shown and stay owed in the
// save until the server hands them out; a board or a coat is owned at once and has no show of its own yet.
import { freeReward, type PassReward } from '../../game/pass';
import { passCollect } from '../../save';
import { giveRewards, type Reward } from '../rewards/give';

const shown = (r: PassReward): Reward[] => (r.type === 'coins' || r.type === 'crystals' ? [{ type: r.type, n: r.n }] : r.type === 'pack' ? [{ type: 'pack', kind: r.kind }] : []);
/** Returns what was collected, or null when there was nothing to collect. `from` is where the show bursts from, in design units. */
export function collectLevel(level: number, from?: { x: number; y: number }): PassReward[] | null {
  const got = passCollect(level);
  if (!got) return null;
  const list = got.flatMap(shown);
  if (list.length) giveRewards(list, { from });
  return got;
}
/** What a level's free reward is called on its plate: a short name and a smaller note under it. */
export function rewardWords(level: number): { text: string; note: string } {
  const r = freeReward(level)[0];
  switch (r.type) {
    case 'coins': return { text: `${r.n}`, note: 'coins' };
    case 'crystals': return { text: `${r.n}`, note: 'Crystals' };
    case 'pack': return r.kind === 'mini' ? { text: 'Mini Pack', note: '3 cards' } : r.kind === 'booster' ? { text: 'Booster', note: '5 cards' } : { text: 'Jumbo Pack', note: '10 cards' };
    case 'board': return { text: 'Red Autumn', note: 'N arena' };
    case 'coat': return { text: 'Jelly Team', note: 'R skin' };
    case 'creature': return { text: 'Creature', note: 'new, free' };
  }
}
