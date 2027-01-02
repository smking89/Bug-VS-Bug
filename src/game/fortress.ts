// The player's fortress (koba, 2027-01-02): creatures come from packs ready to fight but not at full strength.
// Their weapons and armor are crafted in the Forge, power-ups in the Lab, and battles give the XP that the
// Evolution room turns into levels and new forms. The fortress has gear of its own: weapons on its two towers,
// a gate and a war banner, which act in the arena duel (game/arena.ts, `fort`).
// Only rules and numbers in here, no screen code: every cost and curve is data, so the server can take them as
// they are. Every change to what a player owns goes through one function that says why (`spend`, `earn`).
// NOT CONFIRMED by koba, so each is one line to change: every number below.
import { type Gear, type GearTier, isGear, tierOf } from './gear';

export type Mat = 'wood' | 'stone' | 'metal' | 'crystal' | 'diamond';
export const MATS: Mat[] = ['wood', 'stone', 'metal', 'crystal', 'diamond'];
export const MAT_NAME: Record<Mat, string> = { wood: 'Wood', stone: 'Stone', metal: 'Metal', crystal: 'Crystal', diamond: 'Diamond' };
export type Bag = Partial<Record<Mat, number>>;

/** What the fortress itself carries. Towers shoot, the gate shelters those near it, the banner rallies once a match. */
export type FortKind = 'thorn' | 'acid' | 'gate' | 'banner';
export type FortGear = `${FortKind}-${GearTier}`;
export type FortSlot = 'tower1' | 'tower2' | 'gate' | 'banner';
export const FORT_SLOTS: FortSlot[] = ['tower1', 'tower2', 'gate', 'banner'];
export const SLOT_NAME: Record<FortSlot, string> = { tower1: 'Tower 1', tower2: 'Tower 2', gate: 'Gate', banner: 'War banner' };
/** The fortress level a slot opens at. */
export const SLOT_FROM: Record<FortSlot, number> = { tower1: 1, gate: 2, tower2: 3, banner: 5 };
const MATERIAL = ['Wooden', 'Stone', 'Metal', 'Crystal', 'Diamond'];
const pct = (n: number) => `${Math.round(n * 100)}%`;
/** `by` is its strength in each material, wood to diamond: a tower's harm, the share of harm a gate takes off,
 *  the seconds a banner's rally lasts. */
export const FORT: Record<FortKind, { name: string; at: 'tower' | 'gate' | 'banner'; by: [number, number, number, number, number]; does: (n: number) => string }> = {
  thorn: { name: 'Thorn Launcher', at: 'tower', by: [36, 42, 48, 55, 63], does: (n) => `Once a round, a giant thorn hits the rival's strongest creature for ${n}.` },
  acid: { name: 'Acid Cannon', at: 'tower', by: [10, 12, 14, 16, 18], does: (n) => `Once a round, acid splashes up to four rivals standing together for ${n} each.` },
  gate: { name: 'Reinforced Gate', at: 'gate', by: [0.03, 0.04, 0.05, 0.065, 0.08], does: (n) => `Your creatures near your gate take ${pct(n)} less harm.` },
  banner: { name: 'War Banner', at: 'banner', by: [2, 2.5, 3, 3.5, 4], does: (n) => `Once a match, at the showdown, your side rushes for ${n} seconds.` },
};
export const FORT_KINDS = Object.keys(FORT) as FortKind[];
export const ALL_FORT = FORT_KINDS.flatMap((k) => ([1, 2, 3, 4, 5] as const).map((t): FortGear => `${k}-${t}`));
export const isFort = (g: unknown): g is FortGear => ALL_FORT.includes(g as FortGear);
export const fortKind = (g: FortGear) => g.slice(0, -2) as FortKind;
export const fortTier = (g: FortGear) => Number(g.slice(-1)) as GearTier;
export const fortName = (g: FortGear) => `${MATERIAL[fortTier(g) - 1]} ${FORT[fortKind(g)].name}`;
export const fortNote = (g: FortGear) => FORT[fortKind(g)].does(FORT[fortKind(g)].by[fortTier(g) - 1]);
export const fits = (g: FortGear, s: FortSlot) => FORT[fortKind(g)].at === (s === 'tower1' || s === 'tower2' ? 'tower' : s);

/** Power-ups of the arena duel, made and improved in the Lab. Level 0 is not made yet. */
export type LabPower = 'quake' | 'rush' | 'revive';
export const LAB_POWERS: LabPower[] = ['quake', 'rush', 'revive'];
export const LAB_MOST = 3;
export const LAB: Record<LabPower, { name: string; does: (level: number) => string }> = {
  quake: { name: 'Quake', does: (l) => `Shakes rival walkers${l > 1 ? `, ${(l - 1) * 8}% harder` : ''}.` },
  rush: { name: 'Rush', does: (l) => `Your side starts faster for ${7 + (l - 1)} seconds.` },
  revive: { name: 'Revive', does: (l) => `Returns ${4 + (l - 1)} from your graveyard.` },
};

export interface Fortress {
  /** Battles won, which is all the fortress's level is made of. */
  wins: number;
  mats: Record<Mat, number>;
  /** Fortress gear owned, mounted pieces included. */
  gear: Partial<Record<FortGear, number>>;
  /** What is mounted where. */
  on: Partial<Record<FortSlot, FortGear>>;
  /** The level of each power-up made in the Lab. */
  lab: Partial<Record<LabPower, number>>;
  /** Battle XP of each creature, by its id, and the form it has evolved to (1 when not listed). */
  xp: Record<string, number>;
  form: Record<string, number>;
}
/** A new player has a wooden thorn launcher on the first tower and Rush, so both rooms show what they are for. */
export const FRESH_FORT: Fortress = { wins: 0, mats: { wood: 12, stone: 4, metal: 0, crystal: 0, diamond: 0 }, gear: { 'thorn-1': 1 }, on: { tower1: 'thorn-1' }, lab: { rush: 1 }, xp: {}, form: {} };

// ---- The fortress's own level
/** Wins needed to reach each level, from level 1. */
export const LEVEL_WINS = [0, 2, 5, 9, 14, 20, 27, 35, 44, 54];
export const FORT_LEVELS = LEVEL_WINS.length;
export const levelOf = (wins: number) => LEVEL_WINS.filter((w) => wins >= w).length;
/** Wins still missing for the next level, or 0 at the top. */
export const winsToNext = (wins: number) => { const l = levelOf(wins); return l >= FORT_LEVELS ? 0 : LEVEL_WINS[l] - wins; };
/** The best material the Forge can work at a fortress level: stone from 2, metal from 4, crystal from 6, diamond from 8. */
export const tierAt = (level: number): GearTier => (level >= 8 ? 5 : level >= 6 ? 4 : level >= 4 ? 3 : level >= 2 ? 2 : 1);
/** The fortress level a material is first worked at. */
export const levelFor = (tier: number) => [1, 2, 4, 6, 8][tier - 1];
export const slotOpen = (f: Fortress, s: FortSlot) => levelOf(f.wins) >= SLOT_FROM[s];

// ---- Costs
/** What one item of each material costs to craft. Fortress gear costs twice that. Two alike still merge for free. */
export const CRAFT: Bag[] = [{ wood: 8 }, { wood: 6, stone: 10 }, { stone: 8, metal: 10 }, { metal: 8, crystal: 8 }, { crystal: 10, diamond: 6 }];
export const FORT_COST = 2;
/** What a power-up costs to make, and to raise to levels 2 and 3. */
export const LAB_COST: Bag[] = [{ wood: 10, stone: 6 }, { stone: 10, metal: 8 }, { metal: 8, crystal: 8 }];
const times = (b: Bag, n: number): Bag => Object.fromEntries(MATS.filter((m) => b[m]).map((m) => [m, b[m]! * n]));
export const costOfGear = (g: Gear): Bag => CRAFT[tierOf(g) - 1];
export const costOfFort = (g: FortGear): Bag => times(CRAFT[fortTier(g) - 1], FORT_COST);
/** The cost of a power-up's next level, or null when it is at the top. */
export const costOfLab = (f: Fortress, p: LabPower): Bag | null => LAB_COST[f.lab[p] ?? 0] ?? null;
export const canPay = (f: Fortress, cost: Bag) => MATS.every((m) => f.mats[m] >= (cost[m] ?? 0));
export const costWords = (cost: Bag) => MATS.filter((m) => cost[m]).map((m) => `${cost[m]} ${MAT_NAME[m]}`).join(', ');

// ---- Every change, each with its reason. These become the server's calls one to one.
export type Reason = 'craft' | 'craft-fort' | 'lab' | 'evolve' | 'battle' | 'gift';
export interface Entry { why: Reason; mats: Bag; /** Negative when spent. */ sign: 1 | -1 }
const MOST = 99999;
/** Adds materials to the stores. */
export function earn(f: Fortress, mats: Bag, _why: Reason): Fortress {
  return { ...f, mats: Object.fromEntries(MATS.map((m) => [m, Math.min(MOST, f.mats[m] + Math.max(0, Math.floor(mats[m] ?? 0)))])) as Record<Mat, number> };
}
/** Takes materials out, or returns null when there are not enough. */
export function spend(f: Fortress, cost: Bag, _why: Reason): Fortress | null {
  if (!canPay(f, cost)) return null;
  return { ...f, mats: Object.fromEntries(MATS.map((m) => [m, f.mats[m] - (cost[m] ?? 0)])) as Record<Mat, number> };
}

// ---- The Forge
/** Can this material be worked yet? */
export const forgeKnows = (f: Fortress, tier: number) => tier <= tierAt(levelOf(f.wins));
/** Pays for a creature's weapon or armor. The item itself goes to the player's gear (save.ts). */
export function craftGear(f: Fortress, g: Gear): Fortress | null {
  return isGear(g) && forgeKnows(f, tierOf(g)) ? spend(f, costOfGear(g), 'craft') : null;
}
export function craftFort(f: Fortress, g: FortGear): Fortress | null {
  if (!isFort(g) || !forgeKnows(f, fortTier(g))) return null;
  const paid = spend(f, costOfFort(g), 'craft-fort');
  return paid && { ...paid, gear: { ...paid.gear, [g]: (paid.gear[g] ?? 0) + 1 } };
}
/** Two alike become one of the next material. A mounted piece that was used up is replaced by the better one. */
export function mergeFort(f: Fortress, g: FortGear): Fortress | null {
  if (!isFort(g) || fortTier(g) >= 5 || (f.gear[g] ?? 0) < 2) return null;
  const up = `${fortKind(g)}-${fortTier(g) + 1}` as FortGear, gear = { ...f.gear, [g]: f.gear[g]! - 2, [up]: (f.gear[up] ?? 0) + 1 };
  if (!gear[g]) delete gear[g];
  const on = { ...f.on };
  let left = gear[g] ?? 0;
  for (const s of FORT_SLOTS) if (on[s] === g) { if (left > 0) left--; else if (FORT_SLOTS.filter((x) => on[x] === up).length < gear[up]!) on[s] = up; else delete on[s]; }
  return { ...f, gear, on };
}
/** Mounts a piece, or takes the slot's piece down when `g` is null. A piece owned once moves from where it was. */
export function mount(f: Fortress, s: FortSlot, g: FortGear | null): Fortress | null {
  if (!slotOpen(f, s)) return null;
  const on = { ...f.on };
  if (!g) { delete on[s]; return { ...f, on }; }
  if (!f.gear[g] || !fits(g, s)) return null;
  const used = FORT_SLOTS.filter((x) => x !== s && on[x] === g);
  if (used.length >= f.gear[g]!) delete on[used[0]];
  on[s] = g;
  return { ...f, on };
}

// ---- The Lab
export function makePower(f: Fortress, p: LabPower): Fortress | null {
  const cost = costOfLab(f, p), paid = cost && spend(f, cost, 'lab');
  return paid ? { ...paid, lab: { ...paid.lab, [p]: (paid.lab[p] ?? 0) + 1 } } : null;
}

// ---- The Evolution room
/** XP needed to reach each level, from level 1. */
export const LEVEL_XP = [0, 40, 100, 180, 280, 400, 540, 700, 880, 1080];
export const CREATURE_LEVELS = LEVEL_XP.length;
export const XP = { won: 30, lost: 12 };
export const creatureLevel = (xp: number) => LEVEL_XP.filter((n) => xp >= n).length;
/** How far into its level a creature is, from 0 to 1. */
export function intoLevel(xp: number) {
  const l = creatureLevel(xp);
  return l >= CREATURE_LEVELS ? 1 : (xp - LEVEL_XP[l - 1]) / (LEVEL_XP[l] - LEVEL_XP[l - 1]);
}
/** A creature from a pack fights at four fifths of its strength, reaches full strength at level 6 and goes on to level 10. */
export const MIGHT = { first: 0.8, level: 0.04, form: 0.15 };
/** What evolving needs: the creature's level, spare copies of its card, and materials. Form 2, then form 3. */
export const EVOLVE: { level: number; copies: number; cost: Bag }[] = [{ level: 5, copies: 2, cost: { stone: 12, metal: 6 } }, { level: 10, copies: 4, cost: { metal: 12, crystal: 10 } }];
export const formOfCreature = (f: Fortress, id: string) => f.form[id] ?? 1;
/** Times the usual health and harm for one of the player's creatures in the arena. */
export const mightOf = (f: Fortress, id: string) => Math.round((MIGHT.first + MIGHT.level * (creatureLevel(f.xp[id] ?? 0) - 1) + MIGHT.form * (formOfCreature(f, id) - 1)) * 1000) / 1000;
/** The next form's needs, or null when there is none. `forms` is how many forms the creature has. */
export const nextForm = (f: Fortress, id: string, forms = 3) => (formOfCreature(f, id) < Math.min(forms, EVOLVE.length + 1) ? EVOLVE[formOfCreature(f, id) - 1] : null);
/** `copies` is how many spare cards of the creature the player has; the caller hands them in. */
export function canEvolve(f: Fortress, id: string, copies: number, forms = 3) {
  const need = nextForm(f, id, forms);
  return !!need && creatureLevel(f.xp[id] ?? 0) >= need.level && copies >= need.copies && canPay(f, need.cost);
}
export function evolve(f: Fortress, id: string, copies: number, forms = 3): Fortress | null {
  if (!canEvolve(f, id, copies, forms)) return null;
  const paid = spend(f, nextForm(f, id, forms)!.cost, 'evolve');
  return paid && { ...paid, form: { ...paid.form, [id]: formOfCreature(f, id) + 1 } };
}

// ---- After a battle
export interface Spoils { mats: Bag; xp: number; /** The fortress's level before and after. */ was: number; now: number; /** Creatures that gained a level. */ grew: string[] }
/** What a battle leaves: materials, XP for every creature of the deck, and a win for the fortress.
 *  `worth` is how hard the fight was, from 1 (a duel, a first map fight) to 5 (a late realm's boss); `roll` is 0 to 1. */
export function battled(f: Fortress, how: { won: boolean; creatures: string[]; worth?: number; roll?: number }): { fort: Fortress; spoils: Spoils } {
  const worth = Math.max(1, Math.min(5, Math.round(how.worth ?? 1))), roll = how.roll ?? 0.5, was = levelOf(f.wins);
  // Every fight pays in wood and stone; harder fights and a higher fortress add the rarer materials.
  const best = Math.min(5, Math.max(worth, tierAt(was)));
  const mats: Bag = how.won ? { wood: 6, stone: 3 } : { wood: 2, stone: 1 };
  if (how.won) {
    if (best >= 3) mats.metal = 1 + (worth >= 3 ? 2 : 0);
    if (best >= 4 && (worth >= 4 || roll < 0.5)) mats.crystal = worth >= 4 ? 2 : 1;
    if (best >= 5 && (worth >= 5 || roll < 0.2)) mats.diamond = 1;
  }
  const gain = how.won ? XP.won : XP.lost, ids = [...new Set(how.creatures.filter(Boolean))], xp = { ...f.xp }, grew: string[] = [];
  for (const id of ids) { const old = xp[id] ?? 0; xp[id] = Math.min(LEVEL_XP[LEVEL_XP.length - 1], old + gain); if (creatureLevel(xp[id]) > creatureLevel(old)) grew.push(id); }
  const fort = earn({ ...f, xp, wins: f.wins + (how.won ? 1 : 0) }, mats, 'battle');
  return { fort, spoils: { mats, xp: gain, was, now: levelOf(fort.wins), grew } };
}

// ---- What the arena needs to know (game/arena.ts takes this as `fort`)
export interface ArenaFort {
  towers: { kind: 'thorn' | 'acid'; harm: number }[];
  /** The share of harm the gate takes off those near it. */ gate: number;
  /** Seconds of the banner's rally, 0 for none. */ banner: number;
  /** Levels of the power-ups made. Only these are offered. */ lab: Partial<Record<LabPower, number>>;
  /** Times the usual health and harm, by creature, and for any creature not named. */ might: Record<string, number>; all?: number;
}
export function arenaFort(f: Fortress, creatures: string[]): ArenaFort {
  const worth = (s: FortSlot) => { const g = slotOpen(f, s) ? f.on[s] : undefined; return g ? { kind: fortKind(g), n: FORT[fortKind(g)].by[fortTier(g) - 1] } : null; };
  const towers = (['tower1', 'tower2'] as const).flatMap((s) => { const t = worth(s); return t && (t.kind === 'thorn' || t.kind === 'acid') ? [{ kind: t.kind, harm: t.n }] : []; });
  return { towers, gate: worth('gate')?.n ?? 0, banner: worth('banner')?.n ?? 0, lab: { ...f.lab }, might: Object.fromEntries(creatures.filter(Boolean).map((id) => [id, mightOf(f, id)])), all: MIGHT.first };
}
/** A fortress for the computer's side with the same pieces as the player's. In a plain duel its creatures are as strong
 *  as the player's on average, so the match stays even. On the map, `worth` (1 to 5) sets their strength instead, from a
 *  fresh pack's to full strength, so that levels and forms count there. */
export function rivalFort(mine: ArenaFort, worth?: number): ArenaFort & { all: number } {
  const m = Object.values(mine.might), even = m.length ? m.reduce((a, b) => a + b, 0) / m.length : 1;
  const all = Math.round((worth === undefined ? even : MIGHT.first + 0.05 * (Math.max(1, Math.min(5, worth)) - 1)) * 1000) / 1000;
  return { ...mine, lab: { ...mine.lab }, might: {}, all };
}

/** Drops anything a different version saved that no longer makes sense. */
export function cleanFort(raw: unknown): Fortress {
  const from = (raw && typeof raw === 'object' ? raw : null) as Partial<Fortress> | null;
  if (!from) return FRESH_FORT;
  const whole = (n: unknown, most = MOST) => (typeof n === 'number' && n > 0 ? Math.min(most, Math.floor(n)) : 0), table = (t: unknown) => (t && typeof t === 'object' ? (t as Record<string, unknown>) : {});
  const wins = whole(from.wins), mats = Object.fromEntries(MATS.map((m) => [m, whole(table(from.mats)[m])])) as Record<Mat, number>;
  const gear = Object.fromEntries(Object.entries(table(from.gear)).filter(([g, n]) => isFort(g) && whole(n) > 0).map(([g, n]) => [g, whole(n, 999)])) as Fortress['gear'];
  const lab = Object.fromEntries(LAB_POWERS.filter((p) => whole(table(from.lab)[p]) > 0).map((p) => [p, whole(table(from.lab)[p], LAB_MOST)])) as Fortress['lab'];
  const plain = (t: unknown, most: number) => Object.fromEntries(Object.entries(table(t)).filter(([id, n]) => /^[a-z0-9:-]{1,40}$/.test(id) && whole(n) > 0).slice(0, 400).map(([id, n]) => [id, whole(n, most)]));
  let f: Fortress = { wins, mats, gear, on: {}, lab, xp: plain(from.xp, LEVEL_XP[LEVEL_XP.length - 1]), form: plain(from.form, 3) };
  for (const s of FORT_SLOTS) { const g = table(from.on)[s]; if (isFort(g)) f = mount(f, s, g) ?? f; }
  return f;
}
