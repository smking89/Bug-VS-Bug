// Weapons and armor: what each does and how good it is in each material. Add or change items here only.
import { type BugDef, type BugId, formOf, isHybrid, TEAM_SIZE, type UnitId } from './data';

export type GearKind = 'cannon' | 'dagger' | 'lance' | 'scythe' | 'helmet' | 'shell' | 'shield';
export type GearTier = 1 | 2 | 3 | 4 | 5;
/** "lance-3" is a metal lance. */
export type Gear = `${GearKind}-${GearTier}`;
export type Slot = 'weapon' | 'armor';
export type Worn = Partial<Record<Slot, Gear>>;
export type Outfit = Partial<Record<UnitId, Worn>>;
export type Owned = Partial<Record<Gear, number>>;

export const MATERIAL = ['Wooden', 'Stone', 'Metal', 'Crystal', 'Diamond'];
const pct = (n: number) => `${Math.round(n * 100)}%`;
/** `by` is the strength in each material, wood to diamond. */
export const GEAR: Record<GearKind, { name: string; slot: Slot; by: [number, number, number, number, number]; does: (n: number) => string }> = {
  cannon: { name: 'Cannon', slot: 'weapon', by: [0.2, 0.3, 0.4, 0.5, 0.65], does: (n) => `Hits also hurt enemies close by, for ${pct(n)} of the damage.` },
  dagger: { name: 'Dagger', slot: 'weapon', by: [0.1, 0.16, 0.23, 0.31, 0.4], does: (n) => `Attacks ${pct(n)} faster. Nectar makers work faster too.` },
  lance: { name: 'Lance', slot: 'weapon', by: [0.5, 0.8, 1.1, 1.5, 2], does: (n) => `Reaches ${n} tiles further and hits ${pct(n / 10)} harder.` },
  scythe: { name: 'Scythe', slot: 'weapon', by: [0.12, 0.2, 0.3, 0.42, 0.55], does: (n) => `Hits ${pct(n)} harder.` },
  helmet: { name: 'Helmet', slot: 'armor', by: [0.1, 0.16, 0.23, 0.31, 0.4], does: (n) => `Bites hurt ${pct(n)} less.` },
  shell: { name: 'Shell', slot: 'armor', by: [0.2, 0.33, 0.5, 0.7, 1], does: (n) => `${pct(n)} more health.` },
  shield: { name: 'Shield', slot: 'armor', by: [2, 3, 5, 7, 10], does: (n) => `Blocks the first ${n} bites of every wave.` },
};
export const GEAR_KINDS = Object.keys(GEAR) as GearKind[];
export const ALL_GEAR = GEAR_KINDS.flatMap((k) => ([1, 2, 3, 4, 5] as const).map((t): Gear => `${k}-${t}`));
export const kindOf = (g: Gear) => g.slice(0, -2) as GearKind;
export const tierOf = (g: Gear) => Number(g.slice(-1)) as GearTier;
export const slotOf = (g: Gear) => GEAR[kindOf(g)].slot;
const strength = (g: Gear) => GEAR[kindOf(g)].by[tierOf(g) - 1];
export const gearName = (g: Gear) => `${MATERIAL[tierOf(g) - 1]} ${GEAR[kindOf(g)].name}`;
export const gearNote = (g: Gear) => GEAR[kindOf(g)].does(strength(g));
export const isGear = (g: unknown): g is Gear => ALL_GEAR.includes(g as Gear);
export const nextTier = (g: Gear) => (tierOf(g) < 5 ? (`${kindOf(g)}-${tierOf(g) + 1}` as Gear) : null);
/** On sale up to metal; the rest has to be merged or won. */
export const GEAR_PRICE = [120, 280, 650];
export const GEAR_STOCK = GEAR_KINDS.flatMap((k) => ([1, 2, 3] as const).map((t): Gear => `${k}-${t}`));
export const gearPrice = (g: Gear) => GEAR_PRICE[tierOf(g) - 1];
/** Enough for a first merge. */
export const STARTER_GEAR: Owned = { 'scythe-1': 2, 'shell-1': 2 };
/** Waves held between finds. Bosses always leave something, one material better. */
export const FIND_EVERY = 3;

/** What a bug can do with its gear on. */
export type Fitted = BugDef & { /** Share of the damage for those hit beside the target. */ share?: number; /** Share of a bite the helmet takes. */ guard?: number; /** Bites a shield stops each wave. */ blocks?: number };
const made: Record<string, Fitted> = {};
export function fitted(id: BugId, level: number, worn?: Worn): Fitted {
  if (!worn?.weapon && !worn?.armor) return formOf(id, level);
  return (made[`${id}${level}${worn.weapon}${worn.armor}`] ??= (() => {
    const def: Fitted = { ...formOf(id, level) };
    for (const g of [worn.weapon, worn.armor]) {
      if (!g) continue;
      const n = strength(g), harder = (by: number) => { def.damage *= 1 + by; if (def.poison) def.poison = { ...def.poison, perSecond: def.poison.perSecond * (1 + by) }; };
      switch (kindOf(g)) {
        case 'cannon': if (!def.splash) { def.splash = 0.9; def.share = n; } else harder(n / 2); break;
        case 'dagger': def.every /= 1 + n; break;
        case 'lance': if (def.range) def.range += n; harder(n / 10); break;
        case 'scythe': harder(n); break;
        case 'helmet': def.guard = n; break;
        case 'shell': def.hp = Math.round(def.hp * (1 + n)); break;
        case 'shield': def.blocks = n; break;
      }
    }
    return def;
  })());
}
/** The better of each, for two bugs that become one. */
export function better(a?: Worn, b?: Worn): Worn | undefined {
  const pick = (s: Slot) => [a?.[s], b?.[s]].filter((g): g is Gear => !!g).sort((x, y) => tierOf(y) - tierOf(x))[0];
  const weapon = pick('weapon'), armor = pick('armor');
  return weapon || armor ? { ...(weapon && { weapon }), ...(armor && { armor }) } : undefined;
}

export interface Layout<G> { name: string; team: UnitId[]; guard: G[]; outfit: Outfit }
export const LAYOUTS_MAX = 8;
export const countWorn = (outfit: Outfit, g: Gear) => Object.values(outfit).filter((w) => w?.weapon === g || w?.armor === g).length;
/** Takes off whatever isn't owned, or is worn by more bugs than there are of it. */
export function affordable(outfit: Outfit, owned: Owned): Outfit {
  const left: Owned = { ...owned }, out: Outfit = {};
  for (const [bug, worn] of Object.entries(outfit) as [UnitId, Worn][]) {
    const keep: Worn = {};
    for (const s of ['weapon', 'armor'] as const) {
      const g = worn?.[s];
      if (g && isGear(g) && slotOf(g) === s && (left[g] ?? 0) > 0) { left[g]!--; keep[s] = g; }
    }
    if (keep.weapon || keep.armor) out[bug] = keep;
  }
  return out;
}
/** Puts an item on a bug. If none is spare, the bug wearing it hands it over. */
export function equip(outfit: Outfit, owned: Owned, bug: UnitId, g: Gear): Outfit {
  const s = slotOf(g), out: Outfit = { ...outfit };
  if (!owned[g] || out[bug]?.[s] === g) return outfit;
  if (countWorn(out, g) >= owned[g]!) {
    const from = (Object.keys(out) as UnitId[]).find((b) => out[b]?.[s] === g)!;
    const { [s]: _, ...rest } = out[from]!;
    out[from] = rest;
  }
  out[bug] = { ...out[bug], [s]: g };
  return affordable(out, owned);
}
export function takeOff(outfit: Outfit, bug: UnitId, s: Slot): Outfit {
  const { [s]: _, ...rest } = outfit[bug] ?? {};
  return { ...outfit, [bug]: rest };
}
export const addGear = (owned: Owned, g: Gear, n = 1): Owned => ({ ...owned, [g]: Math.max(0, (owned[g] ?? 0) + n) });
/** Two alike become one of the next material. */
export function mergeGear(owned: Owned, g: Gear): Owned | null {
  const up = nextTier(g);
  return up && (owned[g] ?? 0) >= 2 ? addGear(addGear(owned, g, -2), up) : null;
}
/** After a merge, a bug that lost its item gets the better one. */
export function refit(outfit: Outfit, owned: Owned, was: Gear): Outfit {
  const s = slotOf(was), up = nextTier(was)!, kept = affordable(outfit, owned);
  const lost = (Object.keys(outfit) as UnitId[]).find((b) => outfit[b]?.[s] === was && kept[b]?.[s] !== was);
  return lost && countWorn(kept, up) < (owned[up] ?? 0) ? equip(kept, owned, lost, up) : kept;
}
export const canWear = (id: BugId): id is UnitId => !isHybrid(id);
/** "Layout 2", or the next number nobody uses. */
export function freshName(names: string[], base = 'Layout') {
  let n = 1;
  while (names.includes(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}
export const fullTeam = (t: UnitId[]) => t.length === TEAM_SIZE;
