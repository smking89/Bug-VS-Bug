// A bug as it fights right now: its stage and gear, changed by the weather and by day or night.
import { type BugDef, type BugId, BUGS, type When } from './data';
import { type Fitted, fitted, SLOTS, type Worn } from './gear';
import type { Weather } from './types';

export interface Sky { weather: Weather; night: boolean }
const holds = (w: When, sky: Sky) => (w.weather ? w.weather.includes(sky.weather) : w.night === sky.night);
/** Everything that changes this bug under this sky, for the player to read. */
export const notesFor = (id: BugId) => BUGS[id].when?.map((w) => w.note) ?? [];
/** The one at work now, if any. */
export const noteNow = (id: BugId, sky: Sky) => BUGS[id].when?.find((w) => holds(w, sky))?.note;

const known: Record<string, Fitted> = {};
export function tuned(id: BugId, level: number, worn: Worn | undefined, sky: Sky): Fitted {
  const now = BUGS[id].when?.filter((w) => holds(w, sky));
  const def = fitted(id, level, worn);
  if (!now?.length) return def;
  const key = `${id}${level}${worn ? SLOTS.map((s) => worn[s] ?? '-') : ''}${sky.weather}${sky.night}`;
  return (known[key] ??= now.reduce<Fitted>((d, w) => {
    const next: Fitted = { ...d, ...w.set };
    next.damage *= w.power ?? 1;
    if (next.poison && w.power) next.poison = { ...next.poison, perSecond: next.poison.perSecond * w.power };
    next.every /= 1 + (w.faster ?? 0);
    if (next.makes) next.makes = Math.round(next.makes * (w.makes ?? 1));
    // What the last stage gained is never lost.
    if (w.set?.aura && d.aura) next.aura = { ...d.aura, ...w.set.aura, radius: Math.max(d.aura.radius, w.set.aura.radius) };
    if (w.set?.range) next.range = Math.max(d.range, w.set.range);
    if (w.set?.stun && d.stun) next.stun = Math.max(d.stun, w.set.stun);
    if (w.set?.blows && d.blows) next.blows = Math.max(d.blows, w.set.blows);
    if (w.set?.regen && d.regen) next.regen = d.regen + w.set.regen;
    if (w.set?.guard && d.guard) next.guard = 1 - (1 - d.guard) * (1 - w.set.guard);
    return next;
  }, def));
}
/** The other of two attacks that take turns. */
const others = new WeakMap<BugDef, Fitted>();
export function other(def: Fitted): Fitted {
  let o = others.get(def);
  if (!o) others.set(def, (o = { ...def, ...def.turns, damage: def.damage, turns: def.turns }));
  return o;
}
