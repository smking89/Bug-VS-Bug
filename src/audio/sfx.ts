import type { AudioSource } from 'expo-audio';
import type { BugId } from '../game/data';
import type { ArmKind } from '../game/arms';
import { kindOf } from '../game/gear';
import { looksOf } from '../game/look';
import type { Feat, GameEvent } from '../game/engine';
import type { Weather } from '../game/types';
import { MUSIC_TEST, setMusicMuted, setMusicVolume } from '../../assets/music';
import { sfx } from '../../assets/sfx';
import * as speakers from './speakers';
import { VOICE } from './voices';
import { rarityOf } from '../ui/merges';

// Sounds live in assets/sfx. Replace a file of the same name to change a sound.
// Numbered takes (hit_chitin_1, hit_chitin_2, ...) are picked at random when the game
// asks for the plain name (hit_chitin), never the same one twice in a row.
const SFX: Record<string, { source: AudioSource; volume: number; loop: boolean }> = sfx;

const HURT_GAP_MS = 400; // fast bites on one bug should not pile up its cries
const MIN_GAP_MS = 70; // stops a crowd of bugs from stacking the same sound
const lastPlayed: Record<string, number> = {};
const lastTake: Record<string, string> = {};
let muted = false;
/** How loud the player wants sound effects, from 0 to 1. */
let effects = 1;
const heard = <S extends { volume: number }>(s: S): S => (effects === 1 ? s : { ...s, volume: s.volume * effects });
export function setVolumes(music: number, sounds: number) {
  setMusicVolume(music);
  if (sounds === effects) return;
  effects = sounds;
  speakers.loop('air', null); speakers.loop('roll', null);
  setAmbience(air); setRolling(rolling);
}

const LOOPS: Record<Weather, string> = {
  clear: 'ambience_garden_loop', fog: 'ambience_garden_loop', rain: 'weather_rain_loop', 'toxic-rain': 'weather_rain_loop',
  thunderstorm: 'weather_rain_loop', sandstorm: 'weather_sandstorm_loop', blizzard: 'weather_blizzard_loop', heatwave: 'weather_heatwave_loop',
};
let air: Weather | null = null;
let night = false;
let rolling = false;

export const readySound = () => speakers.ready(SFX);

export function setMuted(value: boolean) {
  muted = value;
  setMusicMuted(value);
  setAmbience(air);
  setRolling(rolling);
}

/** Background sound of the current weather. Pass null when no battle is being played. */
export function setAmbience(weather: Weather | null, dark = night) {
  air = weather;
  night = dark;
  const day = weather && !muted ? LOOPS[weather] : null;
  const name = night && day === 'ambience_garden_loop' ? 'night_loop' : day;
  speakers.loop('air', name, name ? heard(SFX[name]) : undefined);
}

/** For the sound check: what is going on, one test of a short sound and one of the music, and a fresh start. */
export const soundState = () => ({ muted, system: speakers.state(), trouble: speakers.soundTrouble });
export const checkSound = () => speakers.check({ ...SFX.wave_start, volume: 1 });
export const checkMusic = () => speakers.check({ source: MUSIC_TEST, volume: 1 });
export async function restartSound() { await speakers.restart(); setAmbience(air); setRolling(rolling); }

/** The rumble of boulders rolling down the lawn. */
export function setRolling(on: boolean) {
  rolling = on;
  speakers.loop('roll', on && !muted ? 'boulder_roll' : null, heard(SFX.boulder_roll));
}

const takes: Record<string, string[]> = {};
for (const key of Object.keys(SFX)) (takes[key.replace(/_\d+$/, '')] ??= []).push(key);

let lastAny = 0;
/** For sounds that make way for all others, like footsteps. */
export const playQuiet = (name: string) => { if (Date.now() - lastAny > 60) playSfx(name); };
/** The one way to make a sound. Unknown names are silent, so files can arrive in any order. */
export function playSfx(name: string) {
  const options = takes[name] ?? (SFX[name] && [name]);
  if (muted || !effects || !options) return;
  const now = Date.now();
  if (now - (lastPlayed[name] ?? 0) < (name.endsWith('_hurt') ? HURT_GAP_MS : MIN_GAP_MS)) return;
  lastPlayed[name] = lastAny = now;
  const fresh = options.length > 1 ? options.filter((o) => o !== lastTake[name]) : options;
  const key = fresh[Math.floor(Math.random() * fresh.length)];
  lastTake[name] = key;
  speakers.play(key, heard(SFX[key]));
}

/** Loads a sound before it is needed, so its first play is on time. */
export function warmSfx(name: string) {
  if (!muted) for (const key of takes[name] ?? []) speakers.warm(key, SFX[key]);
}

/** Its own cry, or that of its family. */
const cry = (id: string, what: 'hurt' | 'death') => { const mine = `${id.replaceAll('-', '_')}_${what}`; return takes[mine] ? mine : takes[`voice_${VOICE[id]}_${what}`] ? `voice_${VOICE[id]}_${what}` : what === 'death' ? 'bug_lost' : ''; };
const own = (id: BugId, what: string) => `${id.replaceAll('-', '_')}_${what}`;
/** A bug's own sound of this kind, or the one it borrows. */
const soundOf = (what: 'attack' | 'hit', id: BugId) => looksOf(id).map((n) => `${what}_${n.replaceAll('-', '_')}`).find((n) => n && takes[n]);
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
  if (e.type === 'enemy-bite') return ['enemy_bite', cry(e.prey, 'hurt')];
  if (e.type === 'unit-death') return [cry(e.unit, 'death')];
  if (e.type === 'enemy-death') return ['enemy_death', cry(e.enemy, 'death')];
  if (e.type === 'merge') return [`merge_${rarityOf(e.result, e.level).toLowerCase()}`, ...(e.isNew ? ['merge_discovery'] : [])];
  const name = oneSound(e);
  return name ? [name] : [];
}

const FEAT: Partial<Record<Feat, string>> = {
  double: 'hit_crit', stun: 'status_stun', shatters: 'frost_shatter', swallow: 'swallow_whole', quake: 'earthquake', storm: 'hit_tempest_archon', trap: 'trapdoor_open', beam: 'beam_solar', strip: 'armor_break',
  leech: 'status_heal', soldier: 'soldier_march', 'soldier-hit': 'hit_ant_swarm', 'soldier-death': 'voice_beetle_small_death', pool: 'hit_toxic', reflect: 'armor_block', blow: 'hit_wind',
};
const ARM_SOUND: Record<ArmKind, [string, string]> = { cannon: ['attack_thorn_cannon', 'hit_thorn_cannon'], dagger: ['attack_slash', 'hit_chitin'], lance: ['attack_stick_sniper', 'hit_stick_sniper'], scythe: ['attack_blade_mantis', 'hit_blade_mantis'] };
function oneSound(e: GameEvent): string | null {
  switch (e.type) {
    case 'feat': return FEAT[e.feat] ?? null;
    case 'night': return e.night ? 'night_fall' : 'day_break';
    case 'move': return 'place_bug';
    case 'rise': return 'zombie_rise';
    case 'boss': return 'boss_arrive';
    case 'alpha': return 'enemy_buzz';
    case 'boss-call': return 'enemy_buzz';
    case 'hop': return 'enemy_buzz';
    case 'charge-ready': return 'enemy_buzz';
    case 'charge': return 'guardian_charge';
    case 'charge-hit': return 'boulder_crush';
    case 'place': return 'place_bug';
    case 'recall': return 'remove_bug';
    case 'blocked': return 'armor_block';
    case 'gear-found': return 'reveal_r';
    case 'wizard': return 'wizard_smash';
    case 'nuke': return 'nuke_blast';
    case 'power': return e.power === 'earthquake' ? 'earthquake' : e.power === 'nuke' ? 'nuke_siren' : e.power === 'wizard' ? 'wizard_arrive' : `powerup_${e.power.replace('-', '_')}`;
    case 'power-over': return 'powerup_expire';
    case 'power-earned': return 'powerup_earned';
    case 'power-merged': return `powerup_merge_t${Math.max(2, Math.min(3, e.tier))}`;
    case 'traitor-bite': return 'enemy_bite';
    case 'weather': return 'weather_change';
    // A weapon somebody wears. It borrows a sound until its own is there.
    case 'arm': case 'arm-hit': { const kind = kindOf(e.gear) as ArmKind, name = `weapon_${kind}${e.type === 'arm' ? '' : '_hit'}`; return e.type === 'arm-hit' && !e.main ? null : takes[name] ? name : ARM_SOUND[kind][e.type === 'arm' ? 0 : 1]; }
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
