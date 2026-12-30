// Every image the game uses. The bugs, lawn and panels come from scripts/import-art.mjs.
import type { ImageSourcePropType } from 'react-native';
import {
  BLADES, BOULDER, BUG_ART, BURST_ART, CARD_AIR, CARD_HORNS, CARD_LIGHT, CARDS, COIN, DEBRIS, DIRT, ENEMY_ART, GROUND_CRACK, GUARDIAN_ART, GUST, ICON_LIVE, LAWN, LIVE, LOADING_BAR, MUTINY_MARK, POWER_ICON, PUSHER, SOD, SHOT_ART, SKIN, SKIN_ART, SKY, TYPE_ICON, WEATHER_ICON, WORDS,
} from './art.generated';
import { type BugId, UNIT_ORDER, type UnitId } from './game/data';
import { LOOK } from './game/look';
import { getSave } from './save';

export { BLADES, BOULDER, BURST_ART, CARD_AIR, CARD_HORNS, CARD_LIGHT, CARDS, COIN, DEBRIS, DIRT, ENEMY_ART, GROUND_CRACK, GUARDIAN_ART, GUST, ICON_LIVE, LAWN, LIVE, LOADING_BAR, MUTINY_MARK, POWER_ICON, PUSHER, SOD, SHOT_ART, SKIN, SKIN_ART, SKY, TYPE_ICON, WEATHER_ICON, WORDS };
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
  /** Guardians only: the still pose without its pedestal. */
  running?: ImageSourcePropType;
} & Partial<Record<Pose, Strip>>;
export type WordId = keyof typeof WORDS;
export type BurstId = keyof typeof BURST_ART;
/** A bug's own muzzle blast or impact, or the one it borrows. */
export const burstOf = (what: 'muzzle' | 'impact', id: BugId): BurstId => {
  for (const name of [`${what}-${id}`, `${what}-${LOOK[id]}`]) if (name in BURST_ART) return name as BurstId;
  return what === 'muzzle' ? 'muzzle-spitter' : 'impact-rhino-beetle';
};
export const shotOf = (id: BugId) => (SHOT_ART[id] ?? SHOT_ART[LOOK[id] as BugId] ?? SHOT_ART.spitter)!;

/** The painting for a bug's stage. A stage that isn't painted yet reuses the one before. */
export const artOf = (id: BugId, stage: number) => BUG_ART[id][Math.min(stage, BUG_ART[id].length) - 1];

/** The same, in the skin the player has put on it. Skins are for the first form. */
export const wornArt = (id: BugId, stage: number): Art => {
  const skin = stage === 1 ? getSave().wearing[id as UnitId] : undefined;
  return skin ? SKIN_ART[skin] : artOf(id, stage);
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
export const PRELOAD = [require('../assets/brand/loading.jpg'), UI_ART.logo, LOADING_BAR.frame, LOADING_BAR.grass, SOD.sheet, PUSHER.sheet].filter(Boolean) as number[];
export const LATER = [
  ...bodies.flatMap((b) => [b.still, b.running]), ...Object.values(SHOT_ART), ...Object.values(TYPE_ICON), ...Object.values(WEATHER_ICON), ...Object.values(POWER_ICON).flat(), MUTINY_MARK, GROUND_CRACK,
  COIN, ...Object.values(SKIN), ...Object.values(LAWN), ...Object.values(BLADES), GUST, BOULDER, DIRT, ...Object.values(DEBRIS).map((d) => d.sheet), ...Object.values(WORDS).map((w) => w.image),
].filter(Boolean) as number[];
