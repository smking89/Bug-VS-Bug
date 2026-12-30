// What the player keeps between visits. Kept on the device; if storage is blocked the game still plays.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { LESSONS } from './game/lessons';
import { type BoardId, BOARDS, type CoatId, COATS, type EffectId, EFFECTS, EFFECTS_ON_SALE, type SkinId, SKINS, START_COINS } from './game/shop';
import { GUARDIAN_IDS, type GuardianId, type Power, isSolo, POWER_SLOTS, POWERS, STARTER_GUARD, STARTER_TEAM, TEAM_SIZE, type UnitId, UNITS } from './game/data';

export interface Settings {
  /** How loud, from 0 to 1. */
  music: number; effects: number;
  quality: 'auto' | 'high' | 'medium' | 'low'; /** How far auto has stepped down. */ reached: 'high' | 'medium' | 'low';
  /** The side of the Fight button. */ hand: 'right' | 'left';
  /** Whether a bug can be carried to another tile. */ drag: boolean;
  vibration: boolean;
}
const SETTINGS: Settings = { music: 1, effects: 1, quality: 'auto', reached: 'high', hand: 'right', drag: true, vibration: true };
export interface Save {
  settings: Settings;
  team: UnitId[];
  /** What the guide calls the player. Empty until chosen. */
  name: string;
  /** How many of the first lessons are done. */
  lessons: number;
  /** The Apex Guardian of each lane, top to bottom. */
  guard: GuardianId[];
  coins: number;
  /** Power-ups from the shop that haven't been used yet. */
  powers: Power[];
  skins: SkinId[];
  /** The skin each bug wears, if any. */
  wearing: Partial<Record<UnitId, SkinId>>;
  /** Coats for the whole team, and the one worn, if any. */
  coats: CoatId[]; coat: CoatId | null;
  /** Boards and effects owned, and the one in use, if any. */
  boards: BoardId[]; board: BoardId | null;
  effects: EffectId[]; effect: EffectId | null;
}
export const NAME_MAX = 14;
/** Letters of any alphabet, digits, spaces and a few marks. */
export const cleanName = (raw: unknown) => (typeof raw === 'string' ? raw.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trimStart().slice(0, NAME_MAX) : '');
const KEY = 'bug-vs-bug-save';
let save: Save = { settings: SETTINGS, team: STARTER_TEAM, name: '', lessons: 0, guard: STARTER_GUARD, coins: START_COINS, powers: [], skins: [], wearing: {}, coats: [], coat: null, boards: [], board: null, effects: [], effect: null };
const listeners = new Set<() => void>();

/** Drops anything a different version saved that no longer makes sense. */
export function clean(raw: unknown): Save {
  const from = (raw && typeof raw === 'object' ? raw : {}) as Partial<Save>;
  const team = [...new Set((Array.isArray(from.team) ? from.team : []).filter((id): id is UnitId => typeof id === 'string' && id in UNITS))].slice(0, TEAM_SIZE);
  for (const id of STARTER_TEAM) if (team.length < TEAM_SIZE && !team.includes(id)) team.push(id);
  const guard = [...new Set((Array.isArray(from.guard) ? from.guard : []).filter((id) => GUARDIAN_IDS.includes(id)))].slice(0, STARTER_GUARD.length);
  for (const id of STARTER_GUARD) if (guard.length < STARTER_GUARD.length && !guard.includes(id)) guard.push(id);
  const lessons = Number.isInteger(from.lessons) ? Math.max(0, Math.min(LESSONS.length, from.lessons!)) : 0;
  const coins = typeof from.coins === 'number' && from.coins >= 0 ? Math.floor(Math.min(from.coins, 1e9)) : START_COINS;
  const powers = (Array.isArray(from.powers) ? from.powers : []).filter((p) => p && p.id in POWERS && [1, 2, 3].includes(p.tier)).slice(0, POWER_SLOTS).map(({ id, tier, with: other }) => ({ id, tier: isSolo(id) ? 1 as const : tier, ...(other && other in POWERS && other !== id && other !== 'nuke' && id !== 'nuke' ? { with: other } : null), bought: true }));
  const skins = [...new Set(Array.isArray(from.skins) ? from.skins : [])].filter((s) => s in SKINS);
  const wearing = Object.fromEntries(Object.entries(from.wearing && typeof from.wearing === 'object' ? from.wearing : {}).filter(([bug, s]) => skins.includes(s) && SKINS[s].bug === bug));
  const coats = [...new Set(Array.isArray(from.coats) ? from.coats : [])].filter((c) => c in COATS), coat = coats.find((c) => c === from.coat) ?? null;
  const boards = [...new Set(Array.isArray(from.boards) ? from.boards : [])].filter((b) => b in BOARDS), bought = [...new Set(Array.isArray(from.effects) ? from.effects : [])].filter((e) => e in EFFECTS);
  const effects = EFFECTS_ON_SALE ? bought : [], refund = EFFECTS_ON_SALE ? 0 : bought.reduce((n, e) => n + EFFECTS[e].price, 0);
  const board = boards.find((b) => b === from.board) ?? null, effect = effects.find((e) => e === from.effect) ?? null;
  const s = { ...SETTINGS, ...(from.settings && typeof from.settings === 'object' ? from.settings : {}) }, part = (n: unknown) => (typeof n === 'number' && n >= 0 && n <= 1 ? n : 1);
  const settings: Settings = {
    music: part(s.music), effects: part(s.effects), quality: ['auto', 'high', 'medium', 'low'].includes(s.quality) ? s.quality : 'auto', reached: ['high', 'medium', 'low'].includes(s.reached) ? s.reached : 'high',
    hand: s.hand === 'left' ? 'left' : 'right', drag: s.drag !== false, vibration: s.vibration !== false,
  };
  return { settings, team, name: cleanName(from.name).trim(), lessons, guard, coins: coins + refund, powers, skins, wearing, coats, coat, boards, board, effects, effect };
}

export async function loadSave() {
  try {
    save = clean(JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null'));
    listeners.forEach((l) => l());
  } catch {
    // Start fresh.
  }
}
export function updateSave(change: Partial<Save>) {
  save = { ...save, ...change };
  listeners.forEach((l) => l());
  try { AsyncStorage.setItem(KEY, JSON.stringify(save)).catch(() => {}); } catch { /* Kept for this visit only. */ }
}
export const addCoins = (n: number) => updateSave({ coins: Math.max(0, save.coins + n) });
export const getSave = () => save;
export const useSave = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, getSave, getSave);
