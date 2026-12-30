// What some bugs can do in some weathers, on top of the usual bonus. Numbers and words are in src/data/combos.json.
import list from '../data/combos.json';
import type { BugId } from './data';
import type { Weather } from './types';

export interface Combo { id: string; weather: Weather; bugs: BugId[]; name: string; note: string; damage?: number; jumps?: number; slow?: number; nectar?: number; faster?: number; crit?: number; seconds?: number }
export const COMBOS = list as Combo[];
const known: Record<string, Combo | null> = {};
/** The combo a bug has in this weather. Hybrids have none. */
export const comboOf = (bug: BugId, weather: Weather): Combo | null => (known[bug + weather] !== undefined ? known[bug + weather] : (known[bug + weather] = COMBOS.find((c) => c.weather === weather && c.bugs.includes(bug)) ?? null));
