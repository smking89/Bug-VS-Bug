// How smoothly each screen runs, for the test tools: koba turns the speed line on, plays, and sends a screenshot of the report.
// It counts the game's own frames. A phone's drawing thread can still stutter without it showing here.
import { tally } from '../tally';

interface Row { frames: number; ms: number; worst: number; stops: number }
const rows = new Map<string, Row>();
let screen = 'Start', on = false, raf = 0, before = 0;
/** The last whole second: frames, its longest gap, and what was counted in it. */
export const lately = { fps: 0, worst: 0, sounds: 0, loads: 0 };
let sec = { from: 0, frames: 0, worst: 0, sounds: 0, loads: 0 };
const listeners = new Set<() => void>();

export const speedOn = () => on;
/** Which screen the frames are counted for. */
export function mark(name: string) { screen = name; }
function frame(ms: number) {
  raf = requestAnimationFrame(frame);
  const gap = before ? ms - before : 0;
  before = ms;
  // A gap of seconds is the app in the background, not a stop.
  if (!gap || gap > 5000) { sec = { from: ms, frames: 0, worst: 0, sounds: tally.sounds, loads: tally.loads }; return; }
  let r = rows.get(screen);
  if (!r) rows.set(screen, (r = { frames: 0, ms: 0, worst: 0, stops: 0 }));
  r.frames++; r.ms += gap; r.worst = Math.max(r.worst, gap); if (gap > 50) r.stops++;
  sec.frames++; sec.worst = Math.max(sec.worst, gap);
  if (ms - sec.from >= 1000) {
    lately.fps = Math.round((sec.frames * 1000) / (ms - sec.from)); lately.worst = Math.round(sec.worst); lately.sounds = tally.sounds - sec.sounds; lately.loads = tally.loads - sec.loads;
    sec = { from: ms, frames: 0, worst: 0, sounds: tally.sounds, loads: tally.loads };
    for (const l of listeners) l();
  }
}
export function setSpeedOn(v: boolean) {
  if (v === on) return;
  on = v; cancelAnimationFrame(raf); before = 0;
  if (v) raf = requestAnimationFrame(frame);
  for (const l of listeners) l();
}
export function clearSpeed() { rows.clear(); }
export const onSpeed = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const speedLine = () => `${screen}: ${lately.fps} fps, stop ${lately.worst} ms, ${lately.sounds} sounds, ${Math.round(tally.sheetMb)} MB in ${tally.sheets} pictures${lately.loads ? `, ${lately.loads} read` : ''}`;
/** One line per screen seen: frames a second, the longest stop, and how many stops were longer than 50 ms each minute. */
export const speedReport = () => [...rows].filter(([, r]) => r.ms > 1500).map(([name, r]) => `${name}: ${Math.round((r.frames * 1000) / r.ms)} fps, longest stop ${Math.round(r.worst)} ms, ${Math.round((r.stops * 60000) / r.ms)} stops a minute, ${Math.round(r.ms / 1000)} s`);
export const loadsLine = () => `${tally.loads} pictures read in ${Math.round(tally.loadMs)} ms, ${Math.round(tally.sheetMb)} MB held, ${tally.sounds} sounds that held the game ${Math.round(tally.soundMs)} ms`;
