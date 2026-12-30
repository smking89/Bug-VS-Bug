// How sounds come out of a browser: one mixer for everything, instead of a separate audio
// player for each sound, which added up to hundreds in a long battle.
import { Asset } from 'expo-asset';
import { liveContext } from './context.web';
import type { Check, Sound } from './speakers';

const TOGETHER = 32; // sounds heard at once
const BUDGET = 60e6; // bytes of decoded sound kept ready
const buffers = new Map<string, { data: Promise<AudioBuffer>; size: number }>();
let playing = 0;
export let soundTrouble = '';
const trouble = (e: unknown) => { soundTrouble = e instanceof Error ? e.message : String(e); };

const audio = liveContext(() => { playing = 0; for (const [slot, l] of Object.entries(loops)) if (l) { const { key, sound } = l; loops[slot] = null; loop(slot, key, sound); } });

/** The files as they come, kept so that a server that stops or a lost connection never silences a battle. */
const files = new Map<string, Promise<ArrayBuffer>>();
const bytesOf = (s: Sound) => {
  const uri = Asset.fromModule(s.source as number).uri;
  if (inside()[uri]) return Promise.resolve(inside()[uri].slice().buffer);
  let file = files.get(uri);
  if (!file) {
    file = fetch(uri).then((r) => { if (!r.ok) throw new Error(`Sound file missing (${r.status})`); return r.arrayBuffer(); });
    files.set(uri, file);
    file.catch(() => files.delete(uri));
  }
  return file.then((b) => b.slice(0)); // decoding empties the copy it is given
};
export async function ready(all: Record<string, Sound>) {
  const waiting = Object.values(all);
  const next = async () => { for (let s = waiting.shift(); s; s = waiting.shift()) await bytesOf(s).catch(trouble); };
  void Promise.all([next(), next(), next(), next()]);
}

/** The preview page carries its sounds inside itself, since such a page may not read files. */
const inside = () => (globalThis as { PACK_RAW?: Record<string, Uint8Array> }).PACK_RAW ?? {};
function load(key: string, s: Sound) {
  const had = buffers.get(key);
  if (had) { buffers.delete(key); buffers.set(key, had); return had.data; } // newest last
  const entry = { size: 0, data: bytesOf(s).then((b) => audio.get().decodeAudioData(b)) };
  buffers.set(key, entry);
  entry.data.then((b) => {
    entry.size = b.length * b.numberOfChannels * 4;
    let total = [...buffers.values()].reduce((n, x) => n + x.size, 0);
    for (const [k, x] of buffers) { if (total < BUDGET || k === key) break; total -= x.size; buffers.delete(k); }
  }).catch((e) => { trouble(e); buffers.delete(key); });
  return entry.data;
}
function start(buffer: AudioBuffer, volume: number, endless = false) {
  const c = audio.get();
  const from = c.createBufferSource(), level = c.createGain();
  from.buffer = buffer; from.loop = endless; level.gain.value = volume;
  from.connect(level).connect(c.destination);
  from.start();
  return { from, level };
}

export function play(key: string, s: Sound) {
  const asked = performance.now();
  audio.wake();
  load(key, s).then((b) => {
    // One that took too long to arrive would no longer fit what is on the screen.
    if (playing >= TOGETHER || performance.now() - asked > 400) return;
    playing++;
    start(b, s.volume).from.onended = () => { playing = Math.max(0, playing - 1); };
  }).catch(trouble);
}
export function warm(key: string, s: Sound) { load(key, s).catch(() => {}); }

const loops: Record<string, { key: string; sound: Sound; stop: () => void } | null> = {};
export function loop(slot: string, key: string | null, s?: Sound) {
  if (loops[slot]?.key === key) return;
  loops[slot]?.stop();
  loops[slot] = null;
  if (!key || !s) return;
  audio.wake();
  let on = true, now: ReturnType<typeof start> | undefined;
  loops[slot] = { key, sound: s, stop: () => { on = false; try { now?.from.stop(); } catch { /* its mixer is gone */ } } };
  load(key, s).then((b) => { if (on) now = start(b, s.volume, true); }).catch(trouble);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Plays one sound and listens in on what the browser sends to the speakers. */
export async function check(s: Sound): Promise<Check> {
  try {
    audio.wake();
    const c = audio.get(), buffer = await Promise.race([load(`check${s.source}`, s), wait(8000).then(() => null)]);
    if (!buffer) return { ok: false, line: 'The file did not load' };
    if (c.state !== 'running') return { ok: false, line: `The browser keeps sound ${c.state}` };
    const from = c.createBufferSource(), ear = c.createAnalyser(), samples = new Float32Array(ear.fftSize);
    from.buffer = buffer; from.connect(ear).connect(c.destination);
    const t = c.currentTime;
    from.start();
    let peak = 0;
    for (let i = 0; i < 40; i++) { await wait(50); ear.getFloatTimeDomainData(samples); for (const v of samples) peak = Math.max(peak, Math.abs(v)); }
    from.stop();
    if (c.currentTime - t < 0.5) return { ok: false, line: 'The browser took it, but its clock stands still' };
    return peak > 0.01 ? { ok: true, line: `Played, loudness ${Math.round(Math.min(1, peak) * 100)}%` } : { ok: false, line: 'Played, but silent' };
  } catch (e) { return { ok: false, line: `Error: ${e instanceof Error ? e.message : String(e)}` }; }
}
export const state = () => { const c = audio.get(); return `${c.state}, ${c.sampleRate} Hz, ${buffers.size} sounds loaded`; };
export async function restart() { soundTrouble = ''; playing = 0; audio.renew(); audio.wake(); }
