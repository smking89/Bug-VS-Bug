// How smoothly the last battle ran, shown on the sound and speed check.
import { judge } from '../quality';
let frames = 0, from = 0, total = 0, seconds = 0, low = 0;
export function newBattleSpeed() { frames = from = total = seconds = low = 0; }
/** Call once per frame with its time in milliseconds. */
export function countFrame(ms: number) {
  if (!from || ms - from > 3000) { from = ms; frames = 0; return; }
  frames++;
  if (ms - from < 1000) return;
  const fps = (frames * 1000) / (ms - from);
  total += frames; seconds += (ms - from) / 1000;
  judge(fps);
  low = low ? Math.min(low, fps) : fps;
  frames = 0; from = ms;
}
export const battleSpeed = () => (seconds ? `${Math.round(total / seconds)} frames a second, lowest ${Math.round(low)}` : 'Play a battle first');
