// How sounds come out of a phone. speakers.web.ts does the same for browsers.
import { Asset } from 'expo-asset';
import { type AudioPlayer, type AudioSource, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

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
    if (player) player.seekTo(0);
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
    now.player.play();
  } catch (e) { trouble(e); }
}
