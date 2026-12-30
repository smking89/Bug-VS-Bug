// iOS and Android. expo-audio repeats these files without a gap (AVQueuePlayer and ExoPlayer).
import { AudioPlayer, createAudioPlayer } from 'expo-audio';
import { MUSIC_SECONDS, MUSIC_VOLUME, MusicLevel } from './index';

const FILES = { calm: require('./music_calm.m4a'), battle: require('./music_battle.m4a'), final: require('./music_final.m4a') };
/** The file the sound check plays. */
export const MUSIC_TEST = FILES.battle;
const FADE_MS = 700;
const players: Partial<Record<MusicLevel, AudioPlayer>> = {};
let hit: AudioPlayer | null = null;
let level: MusicLevel | null = null;
let share = 1;
/** The volume the player asked for in the settings. */
const loud = () => MUSIC_VOLUME * share;
let muted = false;
let paused = false;
let fade: ReturnType<typeof setInterval> | null = null;
let change = 0;

function get(l: MusicLevel) {
  let p = players[l];
  if (!p) {
    p = players[l] = createAudioPlayer(FILES[l]);
    p.loop = true;
    p.volume = 0;
    // A phone that ran out of room for sounds fails here. Start afresh a moment later.
    const mine = p;
    p.addListener('playbackStatusUpdate', (s) => {
      if (!s.error || players[l] !== mine) return;
      delete players[l];
      try { mine.remove(); mine.release(); } catch { /* already gone */ }
      setTimeout(() => { if (level === l) resume(); }, 1500);
    });
  }
  return p;
}

/** Fade to a version of the battle music, or to silence with null. Safe to call every frame. */
export function setMusic(next: MusicLevel | null) {
  if (next === level) return;
  const from = level;
  level = next;
  if (!muted && !paused) void start(from);
}

async function start(from: MusicLevel | null) {
  const id = ++change;
  try {
    if (level) {
      const p = get(level);
      const old = from ? players[from] : undefined;
      if (old?.playing) await p.seekTo((old.currentTime + 0.05) % MUSIC_SECONDS);
      else if (!from) await p.seekTo(0);
      if (id !== change) return;
      p.play();
      if (level === 'final' && from) {
        hit ??= createAudioPlayer(require('./music_to_final.mp3'));
        hit.volume = loud();
        await hit.seekTo(0);
        if (id !== change) return;
        hit.play();
      }
    }
    if (fade) clearInterval(fade);
    const t0 = Date.now();
    const v0 = Object.fromEntries(Object.entries(players).map(([k, p]) => [k, p!.volume]));
    fade = setInterval(() => {
      const t = Math.min(1, (Date.now() - t0) / FADE_MS);
      for (const [k, p] of Object.entries(players)) {
        const to = k === level ? loud() : 0;
        p!.volume = Math.sqrt(v0[k] ** 2 + (to ** 2 - v0[k] ** 2) * t); // equal power
        if (t === 1 && !to) p!.pause();
      }
      if (t === 1 && fade) { clearInterval(fade); fade = null; }
    }, 30);
  } catch {
    // Silence is fine; music must never stop the battle.
  }
}

function stopAll() {
  change++;
  if (fade) { clearInterval(fade); fade = null; }
  hit?.pause();
  for (const [k, p] of Object.entries(players)) { p!.pause(); p!.volume = k === level ? loud() : 0; }
}
function resume() { if (level && !muted && !paused) { const p = get(level); p.volume = loud(); p.play(); } }

export function setMusicMuted(value: boolean) { muted = value; if (value) stopAll(); else resume(); }
/** For the pause menu and when the app goes to the background. */
export function pauseMusic(value: boolean) { paused = value; if (value) stopAll(); else resume(); }
/** How loud, from 0 to 1. */
export function setMusicVolume(value: number) { share = value; const p = level && players[level]; if (p && !muted && !paused && !fade) p.volume = loud(); }
