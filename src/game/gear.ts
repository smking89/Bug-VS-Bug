// Weapons and armor: what each does and how good it is in each material. Add or change items here only.
import { type BugDef, type BugId, formOf, type GuardianId, isHybrid, TEAM_SIZE, type UnitId } from './data';

export type GearKind = 'cannon' | 'dagger' | 'lance' | 'scythe' | 'helmet' | 'shell' | 'shield';
export type GearTier = 1 | 2 | 3 | 4 | 5;
/** "lance-3" is a metal lance. */
export type Gear = `${GearKind}-${GearTier}`;
export type Side = 'weapon' | 'armor';
/** Four weapons and two pieces of armor on every bug and Guardian. The first of each works in full, the others at half strength. */
export type Slot = 'weapon' | 'weapon2' | 'weapon3' | 'weapon4' | 'armor' | 'armor2';
export const ARMS: Slot[] = ['weapon', 'weapon2', 'weapon3', 'weapon4'];
export const PLATES: Slot[] = ['armor', 'armor2'];
export const SLOTS: Slot[] = [...ARMS, ...PLATES];
export const SLOT_NAME: Record<Slot, string> = { weapon: 'Weapon 1', weapon2: 'Weapon 2', weapon3: 'Weapon 3', weapon4: 'Weapon 4', armor: 'Armor 1', armor2: 'Armor 2' };
export const EXTRA = 0.5;
export const sideOf = (s: Slot): Side => (PLATES.includes(s) ? 'armor' : 'weapon');
export const slotsFor = (side: Side) => (side === 'armor' ? PLATES : ARMS);
/** Who can carry things: the team's bugs and the Apex Guardians. */
export type Wearer = UnitId | GuardianId;
/** How strongly an item works in this slot: the first one worn of its side counts in full. */
export const shareIn = (worn: Worn | undefined, s: Slot) => (slotsFor(sideOf(s)).slice(0, slotsFor(sideOf(s)).indexOf(s)).some((x) => worn?.[x]) ? EXTRA : 1);
export type Worn = Partial<Record<Slot, Gear>>;
export type Outfit = Partial<Record<Wearer, Worn>>;
export type Owned = Partial<Record<Gear, number>>;

export const MATERIAL = ['Wooden', 'Stone', 'Metal', 'Crystal', 'Diamond'];
const tiles = (n: number) => `${n} tile${n === 1 ? '' : 's'}`;
const pct = (n: number) => `${Math.round(n * 100)}%`;
const n1 = (n: number) => Math.round(n * 10) / 10;
/** What a Guardian's charge makes of a weapon's damage and an armor's strength. */
const APEX = { cannon: 4, dagger: 1.6, lance: 1 / 30, scythe: 1 / 130, helmet: 10 };
/** `by` is a weapon's damage or an armor's strength in each material, wood to diamond; `every` is the seconds between a weapon's attacks. arms.ts holds how they fly. */
export const GEAR: Record<GearKind, { name: string; slot: Side; every?: number; by: [number, number, number, number, number]; does: (n: number, every: number) => string; /** On an Apex Guardian, when it charges. */ apex: (n: number) => string }> = {
  cannon: { name: 'Cannon', slot: 'weapon', every: 2.6, by: [13, 21, 31, 44, 65], does: (n, s) => `Fires a cannonball every ${n1(s)} seconds: ${n1(n)} damage, and half to those close by.`, apex: (n) => `Fires. When it charges, the lanes beside it take ${Math.round(n * APEX.cannon)} damage.` },
  dagger: { name: 'Dagger', slot: 'weapon', every: 0.9, by: [5, 8, 12, 17, 25], does: (n, s) => `Throws a blade every ${n1(s)} seconds, up to five tiles: ${n1(n)} damage.`, apex: (n) => `Throws blades. When it charges, it cuts the lanes beside it: ${Math.round(n * APEX.dagger)} damage a second for six seconds.` },
  lance: { name: 'Lance', slot: 'weapon', every: 2.2, by: [13, 20, 29, 41, 60], does: (n, s) => `Flies down the lane every ${n1(s)} seconds, through three enemies: ${n1(n)} damage each.`, apex: (n) => `Throws lances. When it charges, enemies in the lanes beside it fly ${tiles(n1(n * APEX.lance))} back.` },
  scythe: { name: 'Scythe', slot: 'weapon', every: 1.8, by: [16, 25, 36, 50, 72], does: (n, s) => `Sweeps close enemies in three lanes every ${n1(s)} seconds: ${n1(n)} damage, half to the sides.`, apex: (n) => `Sweeps close enemies. Its charge takes ${pct(n * APEX.scythe)} more health from a boss.` },
  helmet: { name: 'Helmet', slot: 'armor', by: [0.1, 0.16, 0.23, 0.31, 0.4], does: (n) => `Bites hurt ${pct(n)} less.`, apex: (n) => `Its charge stuns the lanes beside it for ${Math.round(n * APEX.helmet * 10) / 10} seconds.` },
  shell: { name: 'Shell', slot: 'armor', by: [0.2, 0.33, 0.5, 0.7, 1], does: (n) => `${pct(n)} more health.`, apex: (n) => `Its charge heals your bugs in its lane and beside it by ${pct(Math.min(1, n))}.` },
  shield: { name: 'Shield', slot: 'armor', by: [2, 3, 5, 7, 10], does: (n) => `Blocks the first ${Math.ceil(n)} bites of every wave.`, apex: (n) => `Its charge lets your bugs in its lane and beside it each block ${Math.ceil(n)} more bites.` },
};
export const GEAR_KINDS = Object.keys(GEAR) as GearKind[];
export const ALL_GEAR = GEAR_KINDS.flatMap((k) => ([1, 2, 3, 4, 5] as const).map((t): Gear => `${k}-${t}`));
export const kindOf = (g: Gear) => g.slice(0, -2) as GearKind;
export const tierOf = (g: Gear) => Number(g.slice(-1)) as GearTier;
export const slotOf = (g: Gear) => GEAR[kindOf(g)].slot;
const strength = (g: Gear) => GEAR[kindOf(g)].by[tierOf(g) - 1];
export const gearName = (g: Gear) => `${MATERIAL[tierOf(g) - 1]} ${GEAR[kindOf(g)].name}`;
export const gearNote = (g: Gear, share = 1, apex = false) => {
  const k = GEAR[kindOf(g)], n = Math.round(strength(g) * (k.every && !apex ? 1 : share) * 1000) / 1000;
  return apex ? k.apex(n) : k.does(n, (k.every ?? 0) / share);
};
/** Each item worn, with its strength where it is. */
const worked = (worn: Worn) => SLOTS.flatMap((s) => (worn[s] ? [{ kind: kindOf(worn[s]), n: strength(worn[s]) * shareIn(worn, s) }] : []));
export const isGear = (g: unknown): g is Gear => ALL_GEAR.includes(g as Gear);
export const nextTier = (g: Gear) => (tierOf(g) < 5 ? (`${kindOf(g)}-${tierOf(g) + 1}` as Gear) : null);
/** On sale up to metal; the rest has to be merged or won. */
export const GEAR_PRICE = [120, 280, 650];
export const GEAR_STOCK = GEAR_KINDS.flatMap((k) => ([1, 2, 3] as const).map((t): Gear => `${k}-${t}`));
export const gearPrice = (g: Gear) => GEAR_PRICE[tierOf(g) - 1];
/** Enough for a first merge. */
export const STARTER_GEAR: Owned = { 'scythe-1': 2, 'dagger-1': 1, 'shell-1': 2 };
/** Waves held between finds. Bosses always leave something, one material better. */
export const FIND_EVERY = 3;

/** What a bug can do with its gear on. */
export type Fitted = BugDef & { /** Bites a shield stops each wave. */ blocks?: number };
const made: Record<string, Fitted> = {};
export function fitted(id: BugId, level: number, worn?: Worn): Fitted {
  return fit(formOf(id, level), `${id}${level}`, worn);
}
/** Anyone who fights, with its armor on; weapons fight by themselves, see arms.ts. `key` names it. */
export function fit(bare: BugDef, key: string, worn?: Worn): Fitted {
  const on = worn ? PLATES.flatMap((s) => worn[s] ?? []) : [];
  if (!on.length) return bare;
  return (made[`${key}${on}`] ??= (() => {
    const def: Fitted = { ...bare };
    for (const { kind, n } of worked(worn!)) {
      if (kind === 'helmet') def.guard = 1 - (1 - (def.guard ?? 0)) * (1 - n);
      else if (kind === 'shell') def.hp = Math.round(def.hp * (1 + n));
      else if (kind === 'shield') def.blocks = (def.blocks ?? 0) + Math.ceil(n);
    }
    return def;
  })());
}
/** What a Guardian's gear adds to its charge, in its own lane and the ones beside it. */
export function chargeOf(worn?: Worn) {
  const out = { damage: 0, poison: 0, push: 0, boss: 0, stun: 0, mends: 0, blocks: 0 };
  for (const { kind, n } of worn ? worked(worn) : []) {
    if (kind === 'cannon') out.damage += Math.round(n * APEX.cannon);
    else if (kind === 'dagger') out.poison += n * APEX.dagger;
    else if (kind === 'lance') out.push += n * APEX.lance;
    else if (kind === 'scythe') out.boss += n * APEX.scythe;
    else if (kind === 'helmet') out.stun += n * APEX.helmet;
    else if (kind === 'shell') out.mends = Math.min(1, out.mends + n);
    else out.blocks += Math.ceil(n);
  }
  return out;
}
/** The best of both, for two bugs that become one. */
export function better(a?: Worn, b?: Worn): Worn | undefined {
  const all = SLOTS.flatMap((s) => [a?.[s], b?.[s]]).filter((g): g is Gear => !!g).sort((x, y) => tierOf(y) - tierOf(x));
  const out: Worn = {};
  for (const side of ['weapon', 'armor'] as const) all.filter((g) => slotOf(g) === side).slice(0, slotsFor(side).length).forEach((g, i) => { out[slotsFor(side)[i]] = g; });
  return all.length ? out : undefined;
}

export interface Layout<G> { name: string; team: UnitId[]; guard: G[]; outfit: Outfit }
export const LAYOUTS_MAX = 8;
/** Where an item is worn, bug by bug. */
const wearers = (outfit: Outfit, g: Gear) => (Object.keys(outfit) as Wearer[]).flatMap((bug) => SLOTS.filter((s) => outfit[bug]?.[s] === g).map((s) => ({ bug, s })));
export const countWorn = (outfit: Outfit, g: Gear) => wearers(outfit, g).length;
export const isWorn = (worn: Worn | undefined, g: Gear) => SLOTS.some((s) => worn?.[s] === g);
/** Takes off whatever isn't owned, or is worn more often than there are of it. */
export function affordable(outfit: Outfit, owned: Owned): Outfit {
  const left: Owned = { ...owned }, out: Outfit = {};
  for (const [bug, worn] of Object.entries(outfit) as [Wearer, Worn][]) {
    const keep: Worn = {};
    for (const s of SLOTS) {
      const g = worn?.[s];
      if (g && isGear(g) && slotOf(g) === sideOf(s) && (left[g] ?? 0) > 0) { left[g]!--; keep[s] = g; }
    }
    if (Object.keys(keep).length) out[bug] = keep;
  }
  return out;
}
/** Puts an item into a slot of a bug. If none is spare, whoever wears it hands it over, other bugs first. */
export function equip(outfit: Outfit, owned: Owned, bug: Wearer, g: Gear, s: Slot = slotOf(g)): Outfit {
  if (!owned[g] || sideOf(s) !== slotOf(g) || outfit[bug]?.[s] === g) return outfit;
  let out: Outfit = { ...outfit };
  const on = wearers(out, g);
  if (on.length >= owned[g]!) { const from = on.find((x) => x.bug !== bug) ?? on[0]; out = takeOff(out, from.bug, from.s); }
  out[bug] = { ...out[bug], [s]: g };
  return affordable(out, owned);
}
export function takeOff(outfit: Outfit, bug: Wearer, s: Slot): Outfit {
  const { [s]: _, ...rest } = outfit[bug] ?? {};
  return { ...outfit, [bug]: rest };
}
/** Moves what is in one slot to another of the same side; what was there trades places. */
export function moveGear(outfit: Outfit, bug: Wearer, from: Slot, to: Slot): Outfit {
  if (sideOf(from) !== sideOf(to) || from === to) return outfit;
  const { [from]: a, [to]: b, ...rest } = outfit[bug] ?? {};
  return { ...outfit, [bug]: { ...rest, ...(b ? { [from]: b } : null), ...(a ? { [to]: a } : null) } };
}
/** The first empty slot for an item, or else the first one. */
export const roomFor = (worn: Worn | undefined, g: Gear) => { const all = slotsFor(slotOf(g)); return all.find((s) => !worn?.[s]) ?? all[0]; };
export const addGear = (owned: Owned, g: Gear, n = 1): Owned => ({ ...owned, [g]: Math.max(0, (owned[g] ?? 0) + n) });
/** Two alike become one of the next material. */
export function mergeGear(owned: Owned, g: Gear): Owned | null {
  const up = nextTier(g);
  return up && (owned[g] ?? 0) >= 2 ? addGear(addGear(owned, g, -2), up) : null;
}
/** After a merge, a bug that lost its item gets the better one. */
export function refit(outfit: Outfit, owned: Owned, was: Gear): Outfit {
  const up = nextTier(was)!, kept = affordable(outfit, owned);
  const lost = wearers(outfit, was).find(({ bug, s }) => kept[bug]?.[s] !== was);
  return lost && countWorn(kept, up) < (owned[up] ?? 0) ? equip(kept, owned, lost.bug, up, lost.s) : kept;
}
export const canWear = (id: BugId): id is UnitId => !isHybrid(id);
/** "Layout 2", or the next number nobody uses. */
export function freshName(names: string[], base = 'Layout') {
  let n = 1;
  while (names.includes(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}
export const fullTeam = (t: UnitId[]) => t.length === TEAM_SIZE;
