// The Kingdom Pass: a season of 40 levels with a free track and a premium track. Only the free track pays
// anything here. Premium is shown, locked: real payments wait for the store accounts, and coins and Crystals
// have to live on the server first. Premium holds looks and Crystals only, never packs, coins or creatures.
// Every number is Claude's proposal (koba approved the shape on 2027-01-01) and is meant to be tuned.
// Pure rules: the save keeps a PassState, the screens ask this file what it means.

export const PASS_LEVELS = 40;
export const LEVEL_POINTS = 200;
export const SEASON_DAYS = 42;
const DAY = 86_400_000;
/** Points for a battle. A win is only the phone's word, so battles stop paying after a cap each day. */
export const WIN_POINTS = 20, LOSS_POINTS = 10, BATTLE_CAP = 200;

export interface Season { id: string; name: string }
/** The season a fresh pass starts in. It begins the first time the player has a pass and lasts six weeks;
 *  the server will set real dates once the pass lives there. */
export const SEASON: Season = { id: 's1-frostfall', name: 'Frostfall' };

export type PassPack = 'mini' | 'booster' | 'jumbo';
export type PassReward =
  | { type: 'coins'; n: number } | { type: 'crystals'; n: number } | { type: 'pack'; kind: PassPack }
  /** A board skin and a team coat the shop already has (game/shop.ts). */
  | { type: 'board'; id: 'autumn' } | { type: 'coat'; id: 'jelly' }
  /** The season's new creature. Which one is still to be chosen: the claim is kept. */
  | { type: 'creature' };

const SPECIAL: Record<number, PassReward[]> = {
  4: [{ type: 'board', id: 'autumn' }],
  14: [{ type: 'creature' }],
  20: [{ type: 'coat', id: 'jelly' }],
  30: [{ type: 'pack', kind: 'jumbo' }],
  40: [{ type: 'pack', kind: 'jumbo' }, { type: 'coins', n: 300 }],
};
const coins = (level: number): PassReward => ({ type: 'coins', n: level > 20 ? 150 : 100 });
/** What the other levels give, by the level's remainder when divided by five. */
const PLAIN: ((level: number) => PassReward)[] = [coins, () => ({ type: 'pack', kind: 'mini' }), coins, () => ({ type: 'crystals', n: 5 }), () => ({ type: 'pack', kind: 'booster' })];
/** The free reward of a level, 1 to 40. */
export const freeReward = (level: number): PassReward[] => SPECIAL[level] ?? [PLAIN[level % 5](level)];

/** What premium would add at a level. Shown with a lock; nothing grants it yet. */
export interface PremiumReward { text: string; note: string; art: 'card-back' | 'banner' | 'fortress' | 'arena-frost' | 'arena-glass' | 'jadehorn-frost' | 'samurai' | 'jelly' | 'recolor' | 'emote' | 'crystals' }
const PREMIUM: Record<number, PremiumReward> = {
  1: { text: 'Card back', note: 'Frost set', art: 'card-back' },
  5: { text: 'Jelly', note: 'R skin', art: 'jelly' },
  10: { text: 'Banner', note: 'Frost set', art: 'banner' },
  12: { text: 'Samurai', note: 'SR skin', art: 'samurai' },
  20: { text: 'Glass arena', note: 'SSR skin', art: 'arena-glass' },
  25: { text: 'Fortress', note: 'Frost set', art: 'fortress' },
  30: { text: "Winter's End", note: 'UR arena', art: 'arena-frost' },
  40: { text: 'Jadehorn', note: 'UR skin', art: 'jadehorn-frost' },
};
const PREMIUM_PLAIN: PremiumReward[] = [
  { text: 'Emote', note: 'or frame', art: 'emote' }, { text: '15', note: 'Crystals', art: 'crystals' }, { text: '15', note: 'Crystals', art: 'crystals' },
  { text: 'Frost', note: 'N skin', art: 'recolor' }, { text: '25', note: 'Crystals', art: 'crystals' },
];
export const premiumReward = (level: number): PremiumReward => PREMIUM[level] ?? PREMIUM_PLAIN[level % 5];

/** Things that happen in the game and move quests along. */
export type PassEvent = 'play' | 'win' | 'duel-win' | 'map-win' | 'daily-done';
export interface Quest { id: string; text: string; on: PassEvent; need: number; points: number }
const DAILY_POINTS = 30, WEEKLY_POINTS = 150;
const DAILY_POOL: Quest[] = [
  { id: 'd-play-2', text: 'Play 2 battles', on: 'play', need: 2, points: DAILY_POINTS },
  { id: 'd-win-1', text: 'Win a battle', on: 'win', need: 1, points: DAILY_POINTS },
  { id: 'd-duel-1', text: 'Win an arena duel', on: 'duel-win', need: 1, points: DAILY_POINTS },
  { id: 'd-play-3', text: 'Play 3 battles', on: 'play', need: 3, points: DAILY_POINTS },
  { id: 'd-win-2', text: 'Win 2 battles', on: 'win', need: 2, points: DAILY_POINTS },
  { id: 'd-map-1', text: 'Win a fight on the kingdom map', on: 'map-win', need: 1, points: DAILY_POINTS },
];
export const WEEKLY: Quest[] = [
  { id: 'w-win-10', text: 'Win 10 battles', on: 'win', need: 10, points: WEEKLY_POINTS },
  { id: 'w-play-20', text: 'Play 20 battles', on: 'play', need: 20, points: WEEKLY_POINTS },
  { id: 'w-duel-5', text: 'Win 5 arena duels', on: 'duel-win', need: 5, points: WEEKLY_POINTS },
  { id: 'w-map-3', text: 'Win 3 fights on the kingdom map', on: 'map-win', need: 3, points: WEEKLY_POINTS },
  { id: 'w-daily-5', text: 'Finish 5 daily quests', on: 'daily-done', need: 5, points: WEEKLY_POINTS },
];
/** Three of the six daily quests, a different three each day, never two that count the same thing twice over. */
export const dailyQuests = (day: number): Quest[] => [0, 2, 4].map((k) => DAILY_POOL[(((day % 6) + 6) % 6 + k) % 6]);

type Counts = Partial<Record<PassEvent, number>>;
export interface PassState {
  season: string;
  /** When this player's season began, in milliseconds. */
  start: number;
  points: number;
  /** Free levels already collected. */
  claimed: number[];
  /** Today: which day of the season, points battles have paid, what happened, quests already paid. */
  day: { n: number; battle: number; count: Counts; done: string[] };
  week: { n: number; count: Counts; done: string[] };
  /** Packs claimed here and still to be handed out by the server, which owns packs and cards. */
  owed: Record<PassPack, number>;
  /** The season's new creature was claimed. */
  creature: boolean;
}

export const freshPass = (now: number): PassState => ({ season: SEASON.id, start: now, points: 0, claimed: [], day: { n: 0, battle: 0, count: {}, done: [] }, week: { n: 0, count: {}, done: [] }, owed: { mini: 0, booster: 0, jumbo: 0 }, creature: false });
export const dayOf = (s: PassState, now: number) => Math.max(0, Math.floor((now - s.start) / DAY));
export const daysLeft = (s: PassState, now: number) => Math.max(0, SEASON_DAYS - dayOf(s, now));
/** The level reached, 0 to 40, and how far into the next one. */
export const levelAt = (points: number) => Math.min(PASS_LEVELS, Math.floor(points / LEVEL_POINTS));
export const intoLevel = (points: number) => (levelAt(points) >= PASS_LEVELS ? LEVEL_POINTS : points % LEVEL_POINTS);
/** Reached levels whose free reward is still waiting. */
export const waiting = (s: PassState) => Array.from({ length: levelAt(s.points) }, (_, i) => i + 1).filter((l) => !s.claimed.includes(l));

/** Brings a pass up to now: a new day or week clears its counts, and a finished season starts the next.
 *  Packs still owed are kept across seasons. */
export function current(s: PassState, now: number): PassState {
  if (now < s.start) return { ...freshPass(now), owed: s.owed };
  if (dayOf(s, now) >= SEASON_DAYS || s.season !== SEASON.id) return { ...freshPass(now), owed: s.owed };
  const day = dayOf(s, now), week = Math.floor(day / 7);
  return { ...s, day: s.day.n === day ? s.day : { n: day, battle: 0, count: {}, done: [] }, week: s.week.n === week ? s.week : { n: week, count: {}, done: [] } };
}

const count = (c: Counts, e: PassEvent, by = 1): Counts => ({ ...c, [e]: (c[e] ?? 0) + by });
export const progress = (c: Counts, q: Quest) => Math.min(q.need, c[q.on] ?? 0);

/** A battle ended. Pays its points (up to the day's cap) and every quest it completes, once each. */
export function battle(was: PassState, how: { won: boolean; duel?: boolean; map?: boolean }, now: number): { pass: PassState; gained: number; finished: Quest[] } {
  let s = current(was, now);
  const events: PassEvent[] = ['play', ...(how.won ? ['win' as const] : []), ...(how.won && how.duel ? ['duel-win' as const] : []), ...(how.won && how.map ? ['map-win' as const] : [])];
  const paid = Math.min(how.won ? WIN_POINTS : LOSS_POINTS, Math.max(0, BATTLE_CAP - s.day.battle));
  let gained = paid;
  let day = { ...s.day, battle: s.day.battle + paid }, week = { ...s.week };
  for (const e of events) { day = { ...day, count: count(day.count, e) }; week = { ...week, count: count(week.count, e) }; }
  const finished: Quest[] = [];
  for (const q of dailyQuests(day.n)) if (!day.done.includes(q.id) && progress(day.count, q) >= q.need) {
    day = { ...day, done: [...day.done, q.id] }; week = { ...week, count: count(week.count, 'daily-done') };
    finished.push(q); gained += q.points;
  }
  for (const q of WEEKLY) if (!week.done.includes(q.id) && progress(week.count, q) >= q.need) { week = { ...week, done: [...week.done, q.id] }; finished.push(q); gained += q.points; }
  s = { ...s, day, week, points: Math.min(PASS_LEVELS * LEVEL_POINTS, s.points + gained) };
  return { pass: s, gained, finished };
}

/** Collects a reached level's free reward. Null when it isn't reached or was collected before. */
export function claim(was: PassState, level: number, now: number): { pass: PassState; rewards: PassReward[] } | null {
  const s = current(was, now);
  if (!Number.isInteger(level) || level < 1 || level > levelAt(s.points) || s.claimed.includes(level)) return null;
  const rewards = freeReward(level), owed = { ...s.owed };
  for (const r of rewards) if (r.type === 'pack') owed[r.kind] += 1;
  return { pass: { ...s, claimed: [...s.claimed, level].sort((a, b) => a - b), owed, creature: s.creature || rewards.some((r) => r.type === 'creature') }, rewards };
}

const whole = (n: unknown, most: number) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.min(most, Math.floor(n)) : 0);
const EVENTS: PassEvent[] = ['play', 'win', 'duel-win', 'map-win', 'daily-done'];
function counts(raw: unknown): Counts {
  const from = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(EVENTS.map((e) => [e, whole(from[e], 9999)]).filter(([, n]) => n));
}
const ids = (raw: unknown, known: string[]) => [...new Set(Array.isArray(raw) ? raw : [])].filter((id): id is string => known.includes(id as string));
/** What a save may hold of a pass: anything odd is dropped, and it is brought up to now. */
export function cleanPass(raw: unknown, now: number): PassState {
  const from = (raw && typeof raw === 'object' ? raw : {}) as Partial<PassState>;
  if (typeof from.start !== 'number' || !Number.isFinite(from.start) || from.start > now || from.season !== SEASON.id) {
    const owed = (from.owed && typeof from.owed === 'object' ? from.owed : {}) as Record<string, unknown>;
    return { ...freshPass(now), owed: { mini: whole(owed.mini, 999), booster: whole(owed.booster, 999), jumbo: whole(owed.jumbo, 999) } };
  }
  const points = whole(from.points, PASS_LEVELS * LEVEL_POINTS), reached = levelAt(points);
  const day = (from.day && typeof from.day === 'object' ? from.day : {}) as Partial<PassState['day']>, week = (from.week && typeof from.week === 'object' ? from.week : {}) as Partial<PassState['week']>;
  const owed = (from.owed && typeof from.owed === 'object' ? from.owed : {}) as Record<string, unknown>;
  const dayN = whole(day.n, SEASON_DAYS);
  return current({
    season: SEASON.id, start: from.start, points,
    claimed: [...new Set(Array.isArray(from.claimed) ? from.claimed : [])].filter((l): l is number => Number.isInteger(l) && l >= 1 && l <= reached).sort((a, b) => a - b),
    day: { n: dayN, battle: whole(day.battle, BATTLE_CAP), count: counts(day.count), done: ids(day.done, dailyQuests(dayN).map((q) => q.id)) },
    week: { n: whole(week.n, SEASON_DAYS / 7), count: counts(week.count), done: ids(week.done, WEEKLY.map((q) => q.id)) },
    owed: { mini: whole(owed.mini, 999), booster: whole(owed.booster, 999), jumbo: whole(owed.jumbo, 999) },
    creature: from.creature === true,
  }, now);
}
