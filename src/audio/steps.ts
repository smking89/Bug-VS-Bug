// Footsteps: what walks on the lawn sounds like the board it walks on. Flying bugs make none.
import type { BoardId } from '../game/shop';
import { playQuiet } from './sfx';
import { VOICE } from './voices';

export interface Walker { id: string; big: boolean }
/** Seconds between the steps of one bug, and at the least between any two: a full wave is a rustle, not a wall of noise. */
const PACE = 0.42, LEAST = 0.17, HEAVY = 0.55;
let next = 0, nextBig = 0, clock = 0;
/** Call every drawn frame with whoever is walking now. */
export function steps(time: number, board: BoardId | null, walkers: () => Walker[]) {
  // A new battle starts its clock again.
  if (time < clock) next = nextBig = 0;
  clock = time;
  if (time < next) return;
  next = time + LEAST;
  const all = walkers().filter((w) => !VOICE[w.id]?.startsWith('flyer'));
  if (!all.length) return;
  next = time + Math.max(LEAST, PACE / all.length) * (0.9 + Math.random() * 0.2);
  const who = all[Math.floor(Math.random() * all.length)], big = who.big && time >= nextBig;
  if (big) nextBig = time + HEAVY;
  playQuiet(`step_${board ?? 'grass'}${big ? '_big' : ''}`);
}
