// How sounds come out of a phone. speakers.web.ts does the same for browsers.
import { Asset } from 'expo-asset';
import { type AudioPlayer, type AudioSource, createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync } from 'expo-audio';

export interface Sound { source: AudioSource; volume: number }
const VOICES = 2; // copies of one sound that may overlap
/** A phone only has room for so many ready sounds. The one unheard for longest gives up its place. */
const MOST = 16;
const pools: Record<string, { players: AudioPlayer[]; next: number }> = {};
const heard: string[] = [];
const files: Record<string, string> = {};
/** What went wrong last, for the test tools. */
export let soundTrouble = '';
const trouble = (e: unknown) => { soundTrouble = e instanceof Error ? e.message : String(e); };

/** Gets the sound system ready and copies the short sounds onto the phone, so none has to travel over Wi-Fi in a battle. */
export async function ready(all: Record<string, Sound>) {
  // Played even when a phone is silenced, like other games. The player has a sound button for quiet.
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers', allowsRecording: false, shouldPlayInBackground: false }).catch(trouble);
  const names = Object.keys(all);
  const next = async () => {
    for (let name = names.shift(); name; name = names.shift()) {
      try {
        const file = await Asset.fromModule(all[name].source as number).downloadAsync();
        if (file.localUri) files[name] = file.localUri;
      } catch (e) { trouble(e); }
    }
  };
  await Promise.all([next(), next(), next(), next()]);
}

/** Gives a player's decoder and output back to the phone. On Android remove() alone keeps both until some later clean-up, and once about 30 are held the phone plays nothing more. */
function letGo(p: AudioPlayer) {
  try { p.pause(); p.remove(); p.release(); } catch (e) { trouble(e); }
}
function open(key: string, s: Sound, failed: () => void) {
  const player = createAudioPlayer(files[key] ? { uri: files[key] } : s.source);
  player.volume = s.volume;
  player.addListener('playbackStatusUpdate', (now) => { if (now.error) { trouble(now.error); failed(); } });
  return player;
}
function empty(key: string) {
  const old = pools[key]?.players ?? [];
  pools[key] = { players: [], next: 0 };
  old.forEach((p) => p && letGo(p));
}
// After a player fails, the longest unheard ones make way too, so sound comes back by itself.
const pooled = (key: string, s: Sound): AudioPlayer => { const mine = open(key, s, () => { if (pools[key]?.players.includes(mine)) { empty(key); makeRoom(null, MOST / 2); } }); return mine; };
function makeRoom(key: string | null, most = MOST) {
  if (key) {
    const i = heard.indexOf(key);
    if (i >= 0) heard.splice(i, 1);
    heard.push(key);
  }
  while (heard.length > 1 && Object.values(pools).reduce((n, p) => n + p.players.filter(Boolean).length, 0) > most) empty(heard.shift()!);
}

export function play(key: string, s: Sound) {
  try {
    const pool = (pools[key] ??= { players: [], next: 0 });
    let player = pool.players[pool.next];
    if (player) { player.volume = s.volume; player.seekTo(0); }
    else player = pool.players[pool.next] = pooled(key, s);
    pool.next = (pool.next + 1) % VOICES;
    player.play();
    makeRoom(key);
  } catch (e) { trouble(e); } // A sound that fails must never stop the battle.
}

/** Loads a sound before it is needed, so its first play is on time. */
export function warm(key: string, s: Sound) {
  try {
    const pool = (pools[key] ??= { players: [], next: 0 });
    if (!pool.players.length) pool.players[0] = pooled(key, s);
    makeRoom(key);
  } catch (e) { trouble(e); }
}

const loops: Record<string, { key: string; player: AudioPlayer } | null> = {};
/** Plays one endless sound in this slot, or pauses it with null. */
export function loop(slot: string, key: string | null, s?: Sound) {
  try {
    let now = loops[slot];
    if (!key || !s) { now?.player.pause(); return; }
    if (now && now.key !== key) { letGo(now.player); now = null; }
    if (!now) {
      const mine = (now = loops[slot] = { key, player: open(key, s, () => {
        if (loops[slot] !== mine) return;
        loops[slot] = null; letGo(mine.player); makeRoom(null, MOST / 2);
        setTimeout(() => { if (!loops[slot]) loop(slot, key, s); }, 1000);
      }) });
      now.player.loop = true;
    }
    now.player.volume = s.volume;
    now.player.play();
  } catch (e) { trouble(e); }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export interface Check { ok: boolean; line: string }
/** Plays one sound in a player of its own and says what the phone made of it. */
export async function check(s: Sound): Promise<Check> {
  let p: AudioPlayer | null = null, error = '';
  try {
    p = createAudioPlayer(s.source);
    p.volume = 1;
    p.addListener('playbackStatusUpdate', (now) => { if (now.error) error = String((now.error as { message?: string }).message ?? now.error); });
    p.play();
    let loaded = false, at = 0;
    for (let i = 0; i < 12 && !error; i++) { await wait(200); loaded ||= p.isLoaded; at = Math.max(at, p.currentTime); }
    if (error) return { ok: false, line: `Error: ${error}` };
    if (!loaded) return { ok: false, line: 'The file did not load' };
    return at > 0.05 ? { ok: true, line: `Played ${at.toFixed(1)} s` } : { ok: false, line: 'Loaded, but it never started' };
  } catch (e) { return { ok: false, line: `Error: ${e instanceof Error ? e.message : String(e)}` }; } finally { if (p) letGo(p); }
}
/** What the sound system is doing, in a line for the sound check. */
export const state = () => `${Object.keys(files).length} files ready, ${Object.values(pools).reduce((n, p) => n + p.players.filter(Boolean).length, 0)} players open`;
/** Throws everything away and starts over. */
export async function restart() {
  soundTrouble = '';
  for (const key of Object.keys(pools)) empty(key);
  heard.length = 0;
  for (const slot of Object.keys(loops)) { const l = loops[slot]; if (l) letGo(l.player); loops[slot] = null; }
  try { await setIsAudioActiveAsync(true); await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers', allowsRecording: false, shouldPlayInBackground: false }); } catch (e) { trouble(e); }
}
