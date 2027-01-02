// How sounds come out of a phone. speakers.web.ts does the same for browsers.
import { Asset } from 'expo-asset';
import { AT, QUIET } from './all.generated';
import { tally } from '../tally';
import { type AudioPlayer, type AudioSource, createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync } from 'expo-audio';

export interface Sound { source: AudioSource; volume: number }
/** What went wrong last, for the test tools. */
export let soundTrouble = '';
const trouble = (e: unknown) => { soundTrouble = e instanceof Error ? e.message : String(e); };

// Every short sound lives in one file (scripts/make-phone-sounds.mjs) that a handful of voices jump about in.
// Opening a player, starting one and pausing one each stop the whole game until the phone's main thread has
// time, so in a battle the voices are left running, on silence, and are only ever told to jump.
const VOICES = 6;
const TAIL = 0.08; // past the end of a sound, still inside the gap after it
const REST = 4000; // milliseconds on silence before a voice is paused
const BUSY = 40; // at most one new sound in this many milliseconds, apart from the first few
interface Voice { player: AudioPlayer; from: number; until: number; running: boolean; end?: ReturnType<typeof setTimeout>; volume: number }
const voices: Voice[] = [];
let source: AudioSource | null = null;
let lastStart = 0;

/** Gets the sound system ready and copies the sounds onto the phone, so none has to travel over Wi-Fi in a battle. */
export async function ready(_all?: Record<string, Sound>) {
  // Played even when a phone is silenced, like other games. The player has a sound button for quiet.
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers', allowsRecording: false, shouldPlayInBackground: false }).catch(trouble);
  const file = require('../../assets/sfx-phone/all.wav') as number;
  let here: AudioSource = file;
  try {
    const got = await Asset.fromModule(file).downloadAsync();
    if (got.localUri) here = { uri: got.localUri };
  } catch (e) { trouble(e); }
  source = here;
  while (voices.length < VOICES) addVoice();
}

/** Gives a player's decoder and output back to the phone. On Android remove() alone keeps both until some later clean-up, and once about 30 are held the phone plays nothing more. */
function letGo(p: AudioPlayer) {
  try { p.pause(); p.remove(); p.release(); } catch (e) { trouble(e); }
}
function open(from: AudioSource, volume: number, failed: () => void) {
  // The phone reports on its players only now and then: nothing here waits for it.
  const player = createAudioPlayer(from, { updateInterval: 5000 });
  player.volume = volume;
  player.addListener('playbackStatusUpdate', (now) => { if (now.error) { trouble(now.error); failed(); } });
  return player;
}
function addVoice() {
  if (!source) return;
  try {
    const v: Voice = { player: open(source, 1, () => drop(v)), from: 0, until: 0, running: false, volume: 1 };
    voices.push(v);
  } catch (e) { trouble(e); }
}
/** A voice that failed is replaced a moment later, so sound comes back by itself. */
function drop(v: Voice) {
  const i = voices.indexOf(v);
  if (i < 0) return;
  voices.splice(i, 1);
  clearTimeout(v.end);
  letGo(v.player);
  setTimeout(() => { if (voices.length < VOICES) addVoice(); }, 1000);
}
const jump = (v: Voice, to: number) => { void Promise.resolve(v.player.seekTo(to, 0, 0)).catch(trouble); };

export function play(key: string, s: Sound) {
  const spot = AT[key];
  if (!spot || !voices.length) return;
  try {
    const now = Date.now();
    tally.sounds++;
    const free = voices.filter((v) => v.until <= now);
    // In a crowd some sounds are left out: nobody can tell fifteen a second apart.
    if (free.length < VOICES / 2 && now - lastStart < BUSY) return;
    // A voice still running on silence first, then a paused one, then the one heard for longest.
    const v = free.find((x) => x.running) ?? free[0] ?? voices.reduce((a, b) => (b.from < a.from ? b : a));
    lastStart = now;
    clearTimeout(v.end);
    if (v.volume !== s.volume) { v.volume = s.volume; v.player.volume = s.volume; }
    jump(v, spot[0]);
    if (!v.running) { v.running = true; v.player.play(); }
    v.from = now;
    v.until = now + (spot[1] + TAIL) * 1000;
    v.end = setTimeout(() => {
      jump(v, QUIET);
      v.end = setTimeout(() => { v.running = false; try { v.player.pause(); } catch (e) { trouble(e); } }, REST);
    }, (spot[1] + TAIL) * 1000);
    tally.soundMs += Date.now() - now;
  } catch (e) { trouble(e); } // A sound that fails must never stop the battle.
}

/** Nothing to do on a phone: every sound is ready from the start. */
export function warm(_key: string, _s: Sound) {}

const loops: Record<string, { key: string; player: AudioPlayer } | null> = {};
/** Plays one endless sound in this slot, or pauses it with null. */
export function loop(slot: string, key: string | null, s?: Sound) {
  try {
    let now = loops[slot];
    if (!key || !s) { now?.player.pause(); return; }
    if (now && now.key !== key) { letGo(now.player); now = null; }
    if (!now) {
      const mine = (now = loops[slot] = { key, player: open(s.source, s.volume, () => {
        if (loops[slot] !== mine) return;
        loops[slot] = null; letGo(mine.player);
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
export const state = () => (voices.length ? `${voices.length} voices ready, ${voices.filter((v) => v.running).length} in use` : 'Not ready yet');
/** Throws everything away and starts over. */
export async function restart() {
  soundTrouble = '';
  for (const v of voices.splice(0)) { clearTimeout(v.end); letGo(v.player); }
  for (const slot of Object.keys(loops)) { const l = loops[slot]; if (l) letGo(l.player); loops[slot] = null; }
  try { await setIsAudioActiveAsync(true); await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers', allowsRecording: false, shouldPlayInBackground: false }); } catch (e) { trouble(e); }
  await ready();
}
