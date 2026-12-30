// Web. An <audio loop> leaves a small gap, so this uses Web Audio: every version runs on one clock and
// only the volumes change. The files hold half a second of extra music at each end; the loop points skip it.
import { Asset } from 'expo-asset';
import { liveContext } from '../../src/audio/context.web';
import { MUSIC_SECONDS, MUSIC_VOLUME, MusicLevel } from './index';

const FILES: Record<MusicLevel | 'hit', number> = {
  calm: require('./music_calm_web.mp3'), battle: require('./music_battle_web.mp3'),
  final: require('./music_final_web.mp3'), hit: require('./music_to_final.mp3'),
};
/** The file the sound check plays. */
export const MUSIC_TEST = FILES.battle;
const LEAD = 0.25;
const FADE = 0.25; // seconds, time constant
let ctx: AudioContext | null = null;
// If the browser's mixer dies, the music goes on in a new one.
const audio = liveContext(() => { ctx = null; for (const k of Object.keys(gains)) delete gains[k as MusicLevel]; if (!plain && level) void apply(null).catch(() => {}); });
let master: GainNode;
let t0 = 0;
let level: MusicLevel | null = null;
let share = 1;
/** The volume the player asked for in the settings. */
const loud = () => MUSIC_VOLUME * share;
let muted = false;
let paused = false;
const buffers: Partial<Record<string, Promise<AudioBuffer>>> = {};
const gains: Partial<Record<MusicLevel, GainNode>> = {};

function context() {
  if (!ctx) {
    ctx = audio.get();
    master = ctx.createGain();
    master.gain.value = loud();
    master.connect(ctx.destination);
    t0 = ctx.currentTime + 0.05;
  }
  return ctx;
}
const load = (k: MusicLevel | 'hit') => (buffers[k] ??= fetch(Asset.fromModule(FILES[k]).uri)
  .then((r) => r.arrayBuffer()).then((b) => context().decodeAudioData(b))
  .catch((e) => { delete buffers[k]; throw e; })); // asked for again next time

async function track(l: MusicLevel) {
  const buffer = await load(l);
  const c = context();
  if (!gains[l]) {
    const g = (gains[l] = c.createGain());
    g.gain.value = 0;
    g.connect(master);
    const s = c.createBufferSource();
    s.buffer = buffer; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + MUSIC_SECONDS;
    s.connect(g);
    const at = Math.max(c.currentTime + 0.02, t0);
    s.start(at, LEAD + ((at - t0) % MUSIC_SECONDS));
  }
}

/** Fade to a version of the battle music, or to silence with null. Safe to call every frame. */
export function setMusic(next: MusicLevel | null) {
  if (next === level) return;
  const from = level;
  level = next;
  if (plain) return playPlain();
  void apply(from).catch(() => { plain = true; playPlain(); });
}

// Some pages don't let a script read files. There the music plays through ordinary audio
// elements: a tiny gap at each repeat, but the same three versions.
let plain = false;
const tags: Partial<Record<MusicLevel, HTMLAudioElement>> = {};
function playPlain() {
  const quiet = muted || paused;
  const old = Object.values(tags).find((t) => t && !t.paused);
  if (level && !quiet) {
    let tag = tags[level];
    if (!tag) { tag = tags[level] = new Audio(Asset.fromModule(FILES[level]).uri); tag.loop = true; tag.volume = loud(); }
    if (tag !== old) { tag.currentTime = old?.currentTime ?? 0; void tag.play().catch(() => {}); }
  }
  for (const [k, t] of Object.entries(tags)) if (quiet || k !== level) t!.pause();
}
async function apply(from: MusicLevel | null) {
  const c = context();
  const want = level;
  if (want) await track(want);
  if (want !== level) return; // changed again while loading
  for (const [k, g] of Object.entries(gains)) g!.gain.setTargetAtTime(k === level ? 1 : 0, c.currentTime, FADE);
  if (level === 'final' && from) {
    const s = c.createBufferSource();
    s.buffer = await load('hit');
    if (level === 'final') { s.connect(master); s.start(); }
  }
  // Fetch the other versions ahead of time.
  for (const l of ['battle', 'final'] as const) void track(l).catch(() => {});
  void load('hit').catch(() => {});
}
function refresh() { if (plain) playPlain(); audio.hush(muted || paused); }
export function setMusicMuted(value: boolean) { muted = value; refresh(); }
/** For the pause menu and when the app goes to the background. */
export function pauseMusic(value: boolean) { paused = value; refresh(); }
/** How loud, from 0 to 1. */
export function setMusicVolume(value: number) { share = value; if (ctx) master.gain.setTargetAtTime(loud(), ctx.currentTime, 0.05); for (const t of Object.values(tags)) t!.volume = loud(); }
