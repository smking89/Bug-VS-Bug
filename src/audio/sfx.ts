import { AudioPlayer, AudioSource, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { GameEvent } from '../game/engine';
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

let loop: AudioPlayer | null = null;
let loopWanted = false;

export function setMuted(value: boolean) {
  muted = value;
  setAmbience(loopWanted);
}

/** Background garden sound. Runs only while a battle is being played. */
export function setAmbience(on: boolean) {
  loopWanted = on;
  try {
    if (on && !muted) {
      prepare();
      if (!loop) {
        loop = createAudioPlayer(sfx.ambience_garden_loop.source);
        loop.loop = true;
        loop.volume = sfx.ambience_garden_loop.volume;
      }
      loop.play();
    } else {
      loop?.pause();
    }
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

/** Which sound each battle event makes. */
export function soundFor(e: GameEvent): string {
  switch (e.type) {
    case 'place': return 'place_bug';
    case 'recall': return 'remove_bug';
    case 'attack': return `attack_${e.unit.replaceAll('-', '_')}`;
    case 'hit': return e.metal ? 'hit_metal' : 'hit_chitin';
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
