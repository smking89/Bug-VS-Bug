// How sounds come out of a browser: one mixer for everything, instead of a separate audio
// player for each sound, which added up to hundreds in a long battle.
import { Asset } from 'expo-asset';
import { liveContext } from './context.web';
import type { Sound } from './speakers';

const TOGETHER = 32; // sounds heard at once
const BUDGET = 60e6; // bytes of decoded sound kept ready
const buffers = new Map<string, { data: Promise<AudioBuffer>; size: number }>();
let playing = 0;
export let soundTrouble = '';
const trouble = (e: unknown) => { soundTrouble = e instanceof Error ? e.message : String(e); };

const audio = liveContext(() => { playing = 0; for (const [slot, l] of Object.entries(loops)) if (l) { const { key, sound } = l; loops[slot] = null; loop(slot, key, sound); } });

export async function ready(_: Record<string, Sound>) {}

/** The preview page carries its sounds inside itself, since such a page may not read files. */
const inside = () => (globalThis as { PACK_RAW?: Record<string, Uint8Array> }).PACK_RAW ?? {};
function load(key: string, s: Sound) {
  const had = buffers.get(key);
  if (had) { buffers.delete(key); buffers.set(key, had); return had.data; } // newest last
  const uri = Asset.fromModule(s.source as number).uri;
  const bytes = inside()[uri] ? Promise.resolve(inside()[uri].slice().buffer) : fetch(uri).then((r) => r.arrayBuffer());
  const entry = { size: 0, data: bytes.then((b) => audio.get().decodeAudioData(b)) };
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
