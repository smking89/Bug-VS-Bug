// Every image the game uses. The bugs, lawn and panels come from scripts/import-art.mjs.
import type { ImageSourcePropType } from 'react-native';
import {
  GALE_WIND, NUKE_ART, BLADES, BOARD_ART, BOULDER, BUG_ART as PAINTED, BURST_ART, CARD_AIR, CARD_HORNS, CARD_LIGHT, CARDS, COIN, DEBRIS, DIRT, EFFECT_ICON, ENEMY_ART, SOLDIER_ART, LID, FIREFLIES, GRAVE, GROUND_CRACK, GUARDIAN_ART, GUST, ICON_LIVE, LAWN, LIVE, LOADING_BAR, LOGO_LIVE, MUTINY_MARK, POWER_ICON, PUSHER, SOD, SHOT_ART, SKIN, SKIN_ART, SKY, STAR, TYPE_ICON, WEATHER_ICON, WORDS, ZOMBIE_ART,
} from './art.generated';
import { BUGS, type BugId, type EnemyId, UNIT_ORDER, type UnitId } from './game/data';
import { looksOf } from './game/look';
import { UNPAINTED } from './painted.generated';
import type { CoatId } from './game/shop';
import { getSave, updateSave } from './save';

import { COAT_ART, COAT_ICON, CRACKS, GLASS_CHIP } from './coats.generated';
export { COAT_ICON, GLASS_CHIP };
export { SOLDIER_ART, LID, STAR, GALE_WIND, NUKE_ART, BOARD_ART, EFFECT_ICON, BLADES, BOULDER, BURST_ART, CARD_AIR, CARD_HORNS, CARD_LIGHT, CARDS, COIN, DEBRIS, DIRT, ENEMY_ART, FIREFLIES, GRAVE, GROUND_CRACK, GUARDIAN_ART, GUST, ICON_LIVE, LAWN, LIVE, LOADING_BAR, LOGO_LIVE, MUTINY_MARK, POWER_ICON, PUSHER, SOD, SHOT_ART, SKIN, SKIN_ART, SKY, TYPE_ICON, WEATHER_ICON, WORDS };
export type { CardArt, CardLayer, LiveLayer } from './art.generated';
export type Pose = 'idle' | 'walk' | 'attack' | 'death' | 'charge';
/** Square frames in a grid, read left to right and top to bottom. */
export interface Strip {
  sheet: ImageSourcePropType; frames: number; fps: number;
  /** Frames per row. Left out when everything is in one row. */
  cols?: number;
  /** Attacks: the frame where the strike lands. The game lines it up with the hit. */
  hit?: number;
  /** Attacks: where the shot leaves the bug, from 0 to 1 across and down the frame. */
  muzzle?: [number, number];
  /** How large the bug is drawn inside the frame when it needed extra room around it (below 1). */
  scale?: number;
  /** The painted part of every frame: left, top, right, bottom in 255ths. */
  trim?: number[];
}
export type Art = {
  still: ImageSourcePropType;
  /** Guardians only: the pose it charges in. */
  running?: ImageSourcePropType;
} & Partial<Record<Pose, Strip>>;
export type WordId = keyof typeof WORDS;
export type BurstId = keyof typeof BURST_ART;
// Until a new bug is painted it wears another's pictures.
const BUG_ART = PAINTED as unknown as Record<BugId, Art[]>;
for (const id of UNPAINTED as BugId[]) BUG_ART[id] ??= BUG_ART[BUGS[id].standIn!];
/** A bug's own muzzle blast or impact, or the one it borrows. */
export const burstOf = (what: 'muzzle' | 'impact', id: BugId): BurstId => {
  for (const name of looksOf(id).map((n) => `${what}-${n}`)) if (name in BURST_ART) return name as BurstId;
  return what === 'muzzle' ? 'muzzle-spitter' : 'impact-rhino-beetle';
};
export const shotOf = (id: BugId) => SHOT_ART[(looksOf(id) as BugId[]).find((n) => SHOT_ART[n]) ?? 'spitter']!;

/** The painting for a bug's stage. A stage that isn't painted yet reuses the one before. */
export const artOf = (id: BugId, stage: number) => BUG_ART[id][Math.min(stage, BUG_ART[id].length) - 1];

// On the web page a coat's pictures come in a file of their own, fetched when it is first worn.
const coats: Partial<Record<CoatId, Record<string, Art>>> = {};
const fetching = new Set<CoatId>();
function coatArt(coat: CoatId) {
  if (coats[coat] || fetching.has(coat)) return coats[coat];
  const { loadPacks } = globalThis as { loadPacks?: (name: string) => Promise<void> };
  if (!loadPacks) return (coats[coat] = COAT_ART[coat]());
  fetching.add(coat);
  loadPacks(coat).then(() => { coats[coat] = COAT_ART[coat](); updateSave({}); }).catch(() => {}).finally(() => fetching.delete(coat));
}
/** The painted form a bug is drawn as, like "spitter-2". */
export const formName = (id: BugId, stage: number) => { const n = Math.min(stage, BUG_ART[id].length), own = UNPAINTED.includes(id) ? BUGS[id].standIn! : id; return n > 1 ? `${own}-${n}` : own; };
/** What the coat makes of a bug: glass, jelly, or nothing if it wears a skin of its own or has no coat painted. */
export const madeOf = (id: BugId, stage: number): 'glass' | 'jelly' | null => {
  const { coat, wearing } = getSave();
  if (!coat || (stage === 1 && wearing[id as UnitId]) || !coatArt(coat)?.[formName(id, stage)]) return null;
  return coat === 'jelly' ? 'jelly' : 'glass';
};
export const cracksOf = (id: BugId, stage: number) => CRACKS[formName(id, stage)];

/** The same, in the skin or coat the player has put on it. Skins are for the first form. */
export const wornArt = (id: BugId, stage: number): Art => {
  const skin = stage === 1 ? getSave().wearing[id as UnitId] : undefined;
  if (skin) return SKIN_ART[skin];
  const { coat } = getSave();
  return (coat && coatArt(coat)?.[formName(id, stage)]) || artOf(id, stage);
};

/** How an enemy looks: `sick` ones have risen but aren't painted as zombies, so they are colored; `flip` ones are ours and face the other way. */
export function foeArt(e: { id: EnemyId; risen?: boolean; was?: { id: BugId; level: number } }): { art: Art; sick?: boolean; flip?: boolean } {
  const zombie = e.risen && ZOMBIE_ART[e.was?.id ?? e.id];
  if (zombie) return { art: zombie };
  return e.was ? { art: artOf(e.was.id, e.was.level), sick: true, flip: true } : { art: ENEMY_ART[e.id], sick: e.risen };
}
/** The art behind an entry of Battle.formsInReach: "spitter:2", "fly" or "zombie-fly". */
export const formArt = (form: string): Art => {
  const [id, level] = form.split(':');
  if (level) return wornArt(id as BugId, Number(level));
  const dead = id.startsWith('zombie-') ? id.slice(7) : null;
  return dead ? ZOMBIE_ART[dead as EnemyId] ?? ENEMY_ART[dead as EnemyId] ?? artOf(dead as BugId, 1) : ENEMY_ART[id as EnemyId];
};

export const UI_ART = {
  logo: require('../assets/art/ui/logo.png'),
  soundOn: require('../assets/art/ui/sound-on.png'),
  soundOff: require('../assets/art/ui/sound-off.png'),
};

/** Is this stage painted, rather than borrowing the one before? */
export const isPainted = (id: BugId, stage: number) => stage <= BUG_ART[id].length;

// Movement sheets are left out, apart from the Guardians': there are too many to hold in a phone's
// memory at once, so the battle loads each bug's just before it is needed (see Warm).
const bodies: Art[] = [...UNIT_ORDER.map((id) => BUG_ART[id][0]), ...Object.values(ENEMY_ART)];
const isStrip = (v: unknown): v is Strip => !!v && typeof v === 'object' && 'sheet' in v;
export const stripsOf = (art: Art) => Object.values(art).filter(isStrip);
/** A phone loads these for the whole game; the Guardians' come with the battle. */
export const STRIPS = [...Object.values(BURST_ART)];
/** What the loading screen itself needs. */
export const PRELOAD = [require('../assets/loading/arena.jpg'), require('../assets/loading/bar-open.webp'), require('../assets/loading/energy-green.jpg'), require('../assets/loading/energy-red.jpg'), require('../assets/loading/word-loading.webp'), require('../assets/loading/word-tip.webp'), BUG_ART.jadehorn[0].still, BUG_ART.emberfang[0].still, SKIN['panel-info'], UI_ART.logo, LOADING_BAR.frame, LOADING_BAR.grass, SOD.sheet, PUSHER.sheet].filter(Boolean) as number[];
/** Painted only on the battle's canvas, which loads its own copies on a phone. */
export const ON_CANVAS = new Set<number>([...Object.values(LAWN), ...Object.values(BLADES), ...Object.values(SHOT_ART), ...Object.values(DEBRIS).map((d) => d.sheet), GUST, BOULDER, MUTINY_MARK, GROUND_CRACK, GRAVE] as number[]);
export const LATER = [
  ...bodies.flatMap((b) => [b.still, b.running]), ...Object.values(SHOT_ART), ...Object.values(TYPE_ICON), ...Object.values(WEATHER_ICON), ...Object.values(POWER_ICON).flat(), MUTINY_MARK, GROUND_CRACK, GRAVE,
  COIN, ...Object.values(SKIN), ...Object.values(LAWN), ...Object.values(BLADES), GUST, BOULDER, DIRT, ...Object.values(DEBRIS).map((d) => d.sheet), ...Object.values(WORDS).map((w) => w.image),
].filter(Boolean) as number[];
