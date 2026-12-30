// What the player keeps between visits. Kept on the device; if storage is blocked the game still plays.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { LESSONS } from './game/lessons';
import { STARTER_TEAM, TEAM_SIZE, type UnitId, UNITS } from './game/data';

export interface Save {
  team: UnitId[];
  /** What the guide calls the player. Empty until chosen. */
  name: string;
  /** How many of the first lessons are done. */
  lessons: number;
}
export const NAME_MAX = 14;
/** Letters of any alphabet, digits, spaces and a few marks. */
export const cleanName = (raw: unknown) => (typeof raw === 'string' ? raw.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trimStart().slice(0, NAME_MAX) : '');
const KEY = 'bug-vs-bug-save';
let save: Save = { team: STARTER_TEAM, name: '', lessons: 0 };
const listeners = new Set<() => void>();

/** Drops anything a different version saved that no longer makes sense. */
export function clean(raw: unknown): Save {
  const from = (raw && typeof raw === 'object' ? raw : {}) as Partial<Save>;
  const team = [...new Set((Array.isArray(from.team) ? from.team : []).filter((id): id is UnitId => typeof id === 'string' && id in UNITS))].slice(0, TEAM_SIZE);
  for (const id of STARTER_TEAM) if (team.length < TEAM_SIZE && !team.includes(id)) team.push(id);
  const lessons = Number.isInteger(from.lessons) ? Math.max(0, Math.min(LESSONS.length, from.lessons!)) : 0;
  return { team, name: cleanName(from.name).trim(), lessons };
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
export const getSave = () => save;
export const useSave = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, getSave, getSave);
