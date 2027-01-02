// The campaign's chapters and levels. All of it is written in src/data/campaign.json:
// a wave is a list like "3 fly, 2 small fly, big stag-beetle, boss-goliath-stag".
import chapters from '../data/campaign.json';
import { type Build, ENEMIES, type EnemyId } from './data';
import { type Gear, isGear } from './gear';
import type { BoardId } from './shop';
import { type Weather, WEATHERS } from './types';

export interface Group { id: EnemyId; build?: Build; many: number }
export interface Level {
  /** From 1, counted through all chapters. */ n: number;
  name: string; /** Shown before the battle. */ tip: string;
  nectar: number; /** Times the usual enemy health and bite. */ strength: number;
  /** One for each wave, starting over when they run out. */ weather: Weather[];
  waves: Group[][];
  /** For the first win. */ reward: { coins: number; gear?: Gear };
  /** Left out: the player's own lawn. */ board?: BoardId;
  boss?: EnemyId;
  /** Fought in the dark. */ night?: boolean;
}
export interface Chapter { id: string; name: string; about: string; board: BoardId; levels: Level[] }

const SIZES: Record<string, Build> = { big: 'alpha', small: 'runt' };
export function readWave(text: string): Group[] {
  return text.split(',').map((part) => {
    const words = part.trim().split(/\s+/), id = words.pop() as EnemyId;
    const size = words.find((x) => x in SIZES), many = Number(words.find((x) => /^\d+$/.test(x)) ?? 1);
    if (!(id in ENEMIES) || words.some((x) => !(x in SIZES) && !/^\d+$/.test(x))) throw new Error(`campaign.json: can't read "${part.trim()}"`);
    return { id, many, build: size ? SIZES[size] : undefined };
  });
}

let count = 0;
export const CHAPTERS: Chapter[] = chapters.map((c) => ({
  ...c, board: c.board as BoardId,
  levels: c.levels.map((l): Level => {
    const waves = l.waves.map(readWave), gear = l.reward.gear;
    const wrong = l.weather.find((w) => !WEATHERS.includes(w as Weather)) ?? (isGear(gear) ? undefined : gear);
    if (wrong) throw new Error(`campaign.json: "${wrong}" in ${l.name}`);
    return { ...l, n: ++count, waves, weather: l.weather as Weather[], reward: { coins: l.reward.coins, gear: gear as Gear }, board: c.board as BoardId, boss: waves.flat().find((g) => ENEMIES[g.id].calls)?.id };
  }),
}));
export const LEVELS: Level[] = CHAPTERS.flatMap((c) => c.levels);
/** Coins for winning a level again, as a share of its reward. */
export const AGAIN = 0.2;

/** Three stars with every Guardian kept, two with at least three of them. */
export const starsFor = (kept: number) => (kept >= 5 ? 3 : kept >= 3 ? 2 : 1);
/** The last level that may be played, given the stars won so far. */
export function openUpTo(stars: number[]) { const i = LEVELS.findIndex((_, k) => !stars[k]); return i < 0 ? LEVELS.length : i + 1; }
