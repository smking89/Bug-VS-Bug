import { Asset } from 'expo-asset';
import { Platform } from 'react-native';
import { AudioPlayer, AudioSource, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { BugId, isHybrid } from '../game/data';
import { LOOK } from '../game/look';
import type { GameEvent } from '../game/engine';
import type { Weather } from '../game/types';
import { setMusicMuted } from '../../assets/music';
import { sfx } from '../../assets/sfx';

// Sounds live in assets/sfx. Replace a file of the same name to change a sound.
// Numbered takes (hit_chitin_1, hit_chitin_2, ...) are picked at random when the game
// asks for the plain name (hit_chitin), never the same one twice in a row.
const SFX: Record<string, { source: AudioSource; volume: number; loop: boolean }> = sfx;

const VOICES = 3; // copies of one sound that may overlap
const HURT_GAP_MS = 400; // fast bites on one bug should not pile up its cries
const MIN_GAP_MS = 70; // stops a crowd of bugs from stacking the same sound
/** A phone only has room for so many ready sounds. The one unheard for longest gives up its place. */
const MOST = Platform.OS === 'web' ? 400 : 28;
const pools: Record<string, { players: AudioPlayer[]; next: number }> = {};
const lastPlayed: Record<string, number> = {};
const heard: string[] = [];
/** What went wrong last, for the test tools. */
export let soundTrouble = '';
const trouble = (e: unknown) => { soundTrouble = e instanceof Error ? e.message : String(e); };
const lastTake: Record<string, string> = {};
let muted = false;
let modeSet = false;

const LOOPS: Record<Weather, keyof typeof sfx> = {
  clear: 'ambience_garden_loop', fog: 'ambience_garden_loop', rain: 'weather_rain_loop', 'toxic-rain': 'weather_rain_loop',
  thunderstorm: 'weather_rain_loop', sandstorm: 'weather_sandstorm_loop', blizzard: 'weather_blizzard_loop', heatwave: 'weather_heatwave_loop',
};
let loop: { name: string; player: AudioPlayer } | null = null;
let loopWanted: Weather | null = null;
let night = false;

export function setMuted(value: boolean) {
  muted = value;
  setMusicMuted(value);
  setAmbience(loopWanted);
}

/** Background sound of the current weather. Pass null when no battle is being played. */
export function setAmbience(weather: Weather | null, dark = night) {
  loopWanted = weather;
  night = dark;
  try {
    const day = weather && LOOPS[weather];
    const name = night && day === 'ambience_garden_loop' ? 'night_loop' : day;
    if (loop && loop.name !== name && name) { loop.player.remove(); loop = null; }
    if (!name || muted) { loop?.player.pause(); return; }
    prepare();
    if (!loop) {
      loop = { name, player: createAudioPlayer(sfx[name].source) };
      loop.player.loop = true;
      loop.player.volume = sfx[name].volume;
    }
    loop.player.play();
  } catch {
    // Silence is fine; see playSfx.
  }
}

/** The rumble of boulders rolling down the lawn. */
export function setRolling(on: boolean) {
  try {
    if (!on || muted) { rumble?.pause(); return; }
    prepare();
    if (!rumble) { rumble = voice('boulder_roll'); rumble.loop = true; }
    rumble.play();
  } catch {
    // Silence is fine; see playSfx.
  }
}
let rumble: AudioPlayer | null = null;

function prepare() {
  if (modeSet) return;
  modeSet = true;
  // Played even when a phone is silenced, like other games. The player has a sound button for quiet.
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers', allowsRecording: false, shouldPlayInBackground: false }).catch(trouble);
}

const files: Record<string, string> = {};
/** Gets the sound system ready, and on a phone copies the short sounds onto it, so none has to travel over Wi-Fi in a battle. */
export async function readySound() {
  prepare();
  if (Platform.OS === 'web') return;
  const names = Object.keys(SFX);
  const next = async () => {
    for (let name = names.shift(); name; name = names.shift()) {
      try {
        const file = await Asset.fromModule(SFX[name].source as number).downloadAsync();
        if (file.localUri) files[name] = file.localUri;
      } catch (e) { trouble(e); }
    }
  };
  await Promise.all([next(), next(), next(), next()]);
}

const takes: Record<string, string[]> = {};
for (const key of Object.keys(SFX)) (takes[key.replace(/_\d+$/, '')] ??= []).push(key);

/** The one way to make a sound. Unknown names are silent, so files can arrive in any order. */
export function playSfx(name: string) {
  const options = takes[name] ?? (SFX[name] && [name]);
  if (muted || !options) return;
  const now = Date.now();
  if (now - (lastPlayed[name] ?? 0) < (name.endsWith('_hurt') ? HURT_GAP_MS : MIN_GAP_MS)) return;
  lastPlayed[name] = now;
  const fresh = options.length > 1 ? options.filter((o) => o !== lastTake[name]) : options;
  const key = fresh[Math.floor(Math.random() * fresh.length)];
  lastTake[name] = key;
  try {
    prepare();
    const pool = (pools[key] ??= { players: [], next: 0 });
    let player = pool.players[pool.next];
    if (player) player.seekTo(0);
    else player = pool.players[pool.next] = voice(key);
    pool.next = (pool.next + 1) % VOICES;
    player.play();
    makeRoom(key);
  } catch (e) {
    trouble(e);
    // A sound that fails must never stop the battle.
  }
}

function voice(key: string) {
  const player = createAudioPlayer(files[key] ? { uri: files[key] } : SFX[key].source);
  player.volume = SFX[key].volume;
  return player;
}

function makeRoom(key: string) {
  const i = heard.indexOf(key);
  if (i >= 0) heard.splice(i, 1);
  heard.push(key);
  let total = Object.values(pools).reduce((n, p) => n + p.players.filter(Boolean).length, 0);
  while (total > MOST && heard.length > 6) {
    const old = pools[heard.shift()!];
    for (const p of old.players) if (p) { p.remove(); total--; }
    old.players = []; old.next = 0;
  }
}

/** Loads a sound before it is needed, so its first play is on time. */
export function warmSfx(name: string) {
  if (muted) return;
  try {
    prepare();
    for (const key of takes[name] ?? []) {
      const pool = (pools[key] ??= { players: [], next: 0 });
      if (!pool.players.length) pool.players[0] = voice(key);
      makeRoom(key);
    }
  } catch {
    // It will load when first played.
  }
}


const own = (id: BugId, what: string) => `${id.replaceAll('-', '_')}_${what}`;
/** A bug's own sound of this kind, or the one it borrows. */
const soundOf = (what: 'attack' | 'hit', id: BugId) => [id, LOOK[id]].map((n) => n && `${what}_${n.replaceAll('-', '_')}`).find((n) => n && takes[n]);
const HIT: Partial<Record<BugId, string>> = { 'glow-scorpion': 'hit_toxic', 'toxic-caterpillar': 'hit_toxic', voltwasp: 'hit_electric', 'volt-dragonfly': 'hit_electric', 'crystal-scorpion': 'hit_ice', 'frost-moth': 'hit_ice' };
export const attackSound = (id: BugId) => (id === 'nectar-firefly' ? 'nectar_make' : soundOf('attack', id) ?? '');
/** These recordings include the wind-up, so they start with the attack. The rest start as the strike lands. */
const WITH_WINDUP = ['attack_glow_scorpion', 'nectar_make'];

/** Which sounds each battle event makes. */
export function soundFor(e: GameEvent): string[] {
  if (e.type === 'attack' || e.type === 'strike') {
    const name = attackSound(e.unit);
    return name && WITH_WINDUP.includes(name) === (e.type === 'attack') ? [name] : [];
  }
  // A bug with its own cries uses them.
  if (e.type === 'enemy-bite') return ['enemy_bite', own(e.prey, 'hurt')];
  if (e.type === 'unit-death') return [takes[own(e.unit, 'death')] ? own(e.unit, 'death') : 'bug_lost'];
  const name = oneSound(e);
  return name ? [name] : [];
}

function oneSound(e: GameEvent): string | null {
  switch (e.type) {
    case 'move': return 'place_bug';
    case 'rise': return 'zombie_rise';
    case 'boss': return 'boss_arrive';
    case 'boss-call': return 'enemy_buzz';
    case 'hop': return 'enemy_buzz';
    case 'place': return 'place_bug';
    case 'recall': return 'remove_bug';
    case 'merge': return e.isNew ? 'merge_discovery' : isHybrid(e.result) ? 'merge_success' : 'evolve';
    case 'power': return e.power === 'earthquake' ? 'earthquake' : `powerup_${e.power.replace('-', '_')}`;
    case 'power-over': return 'powerup_expire';
    case 'power-earned': return 'powerup_earned';
    case 'power-merged': return 'powerup_merge';
    case 'traitor-bite': return 'enemy_bite';
    case 'weather': return 'weather_change';
    // Every weapon lands with its own sound.
    case 'shatter': return soundOf('hit', e.unit) ?? 'hit_chitin';
    case 'hit': return e.by === 'boulder-dung' ? 'boulder_crush' : (takes[`hit_${e.by.replaceAll('-', '_')}`] ? soundOf('hit', e.by) : HIT[e.by]) ?? soundOf('hit', e.by) ?? (e.metal ? 'hit_metal' : 'hit_chitin');
    case 'enemy-death': return 'enemy_death';
    case 'nectar': return 'nectar_collect';
    case 'wave-start': return e.final ? 'wave_final' : 'wave_start';
    case 'ground': return e.side === 'blue' ? 'lawn_turn_blue' : 'lawn_turn_red';
    case 'guardian': return 'guardian_activate';
    case 'won': return 'victory';
    case 'lost': return 'defeat';
    case 'wave-clear': return 'wave_clear';
    default: return null;
  }
}
