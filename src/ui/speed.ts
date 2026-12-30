// How smoothly the last battle ran, shown on the sound and speed check.
import { judge } from '../quality';
/** Where the time of a battle went, in milliseconds. */
const spent = { rules: 0, paint: 0 };
let worst = 0, before = 0, all = 0;
export function spend(on: keyof typeof spent, ms: number) { spent[on] += ms; }
let frames = 0, from = 0, total = 0, seconds = 0, low = 0;
export function newBattleSpeed() { frames = from = total = seconds = low = worst = before = all = spent.rules = spent.paint = 0; }
/** Call once per frame with its time in milliseconds. */
export function countFrame(ms: number) {
  if (before && ms - before < 3000) { worst = Math.max(worst, ms - before); all++; }
  before = ms;
  if (!from || ms - from > 3000) { from = ms; frames = 0; return; }
  frames++;
  if (ms - from < 1000) return;
  const fps = (frames * 1000) / (ms - from);
  total += frames; seconds += (ms - from) / 1000;
  judge(fps);
  low = low ? Math.min(low, fps) : fps;
  frames = 0; from = ms;
}
export const battleSpeed = () => (seconds ? `${Math.round(total / seconds)} frames a second, lowest ${Math.round(low)}, longest stop ${Math.round(worst)} ms, rules ${(spent.rules / Math.max(1, all)).toFixed(1)}, paint ${(spent.paint / Math.max(1, all)).toFixed(1)}` : 'Play a battle first');
