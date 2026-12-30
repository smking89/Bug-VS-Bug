import { AudioPlayer, AudioSource, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { BugId, isHybrid } from '../game/data';
import type { GameEvent } from '../game/engine';
import type { Weather } from '../game/types';
import { sfx } from '../../assets/sfx';

// Sounds live in assets/sfx. Replace a file of the same name to change a sound.
// Numbered takes (hit_chitin_1, hit_chitin_2, ...) are picked at random when the game
// asks for the plain name (hit_chitin).
const SFX: Record<string, { source: AudioSource; volume: number; loop: boolean }> = sfx;

const VOICES = 3; // copies of one sound that may overlap
const MIN_GAP_MS = 70; // stops a crowd of bugs from stacking the same sound
const pools: Record<string, { players: AudioPlayer[]; next: number }> = {};
const lastPlayed: Record<string, number> = {};
let muted = false;
let modeSet = false;

const LOOPS: Record<Weather, keyof typeof sfx> = {
  clear: 'ambience_garden_loop', fog: 'ambience_garden_loop', rain: 'weather_rain_loop', 'toxic-rain': 'weather_rain_loop',
  thunderstorm: 'weather_rain_loop', sandstorm: 'weather_sandstorm_loop', blizzard: 'weather_blizzard_loop', heatwave: 'weather_heatwave_loop',
};
let loop: { name: string; player: AudioPlayer } | null = null;
let loopWanted: Weather | null = null;

export function setMuted(value: boolean) {
  muted = value;
  setAmbience(loopWanted);
}

/** Background sound of the current weather. Pass null when no battle is being played. */
export function setAmbience(weather: Weather | null) {
  loopWanted = weather;
  try {
    const name = weather && LOOPS[weather];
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

function prepare() {
  if (modeSet) return;
  modeSet = true;
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
}

const takes: Record<string, string[]> = {};
for (const key of Object.keys(SFX)) (takes[key.replace(/_\d+$/, '')] ??= []).push(key);

/** The one way to make a sound. Unknown names are silent, so files can arrive in any order. */
export function playSfx(name: string) {
  const options = SFX[name] ? [name] : takes[name];
  if (muted || !options) return;
  const now = Date.now();
  if (now - (lastPlayed[name] ?? 0) < MIN_GAP_MS) return;
  lastPlayed[name] = now;
  const key = options[Math.floor(Math.random() * options.length)];
  try {
    prepare();
    const pool = (pools[key] ??= { players: [], next: 0 });
    let player = pool.players[pool.next];
    if (!player) {
      player = createAudioPlayer(SFX[key].source);
      player.volume = SFX[key].volume;
      pool.players[pool.next] = player;
    } else {
      player.seekTo(0);
    }
    pool.next = (pool.next + 1) % VOICES;
    player.play();
  } catch {
    // A sound that fails must never stop the battle.
  }
}

const ATTACK: Partial<Record<BugId, string>> = {
  scorpwasp: 'attack_spitter', voltwasp: 'hit_electric', 'crystal-scorpion': 'attack_glow_scorpion', 'spider-commander': 'attack_ant_swarm',
  'steel-centistag': 'attack_slash', 'magmafrost-beetle': 'attack_rhino_beetle', 'dragon-emperor': 'attack_rhino_beetle',
  'venom-tanker': 'attack_glow_scorpion', 'twin-bombard': 'attack_thorn_cannon',
};

/** Which sound each battle event makes. */
export function soundFor(e: GameEvent): string | null {
  switch (e.type) {
    case 'place': return 'place_bug';
    case 'recall': return 'remove_bug';
    case 'attack': return null; // the sound belongs to the strike, not the wind-up
    case 'strike': return ATTACK[e.unit] ?? `attack_${e.unit.replaceAll('-', '_')}`;
    case 'merge': return e.isNew ? 'merge_discovery' : isHybrid(e.result) ? 'merge_success' : 'evolve';
    case 'auto-merge': return e.on ? 'powerup_auto_merge' : 'powerup_expire';
    case 'weather': return 'weather_change';
    case 'hit': return e.matchup > 1 ? 'hit_super' : e.matchup < 1 ? 'hit_weak' : e.metal ? 'hit_metal' : 'hit_chitin';
    case 'enemy-bite': return 'enemy_bite';
    case 'enemy-death': return 'enemy_death';
    case 'unit-death': return 'bug_lost';
    case 'nectar': return 'nectar_collect';
    case 'wave-start': return e.final ? 'wave_final' : 'wave_start';
    case 'guardian': return 'guardian_activate';
    case 'won': return 'victory';
    case 'lost': return 'defeat';
    case 'wave-clear': return 'wave_clear';
  }
}
