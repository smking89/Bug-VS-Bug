// Every image the game uses. The bugs, lawn and panels come from scripts/import-art.mjs.
import type { ImageSourcePropType } from 'react-native';
import { BURST_ART, ENEMY_ART, GUARDIAN_ART, SHOT_ART, SKIN, UNIT_ART } from './art.generated';

export { BURST_ART, ENEMY_ART, GUARDIAN_ART, SHOT_ART, SKIN, UNIT_ART };
export type Pose = 'idle' | 'walk' | 'attack' | 'death' | 'charge';
/** One row of square frames. */
export interface Strip { sheet: ImageSourcePropType; frames: number; fps: number }
export type Art = {
  still: ImageSourcePropType;
  /** Guardians only: the still pose without its pedestal. */
  running?: ImageSourcePropType;
} & Partial<Record<Pose, Strip>>;
export type BurstId = keyof typeof BURST_ART;

export const UI_ART = {
  logo: require('../assets/art/ui/logo.png'),
  soundOn: require('../assets/art/ui/sound-on.png'),
  soundOff: require('../assets/art/ui/sound-off.png'),
};

const bodies: Art[] = [...Object.values(UNIT_ART), ...Object.values(ENEMY_ART), ...Object.values(GUARDIAN_ART)];
const isStrip = (v: unknown): v is Strip => !!v && typeof v === 'object' && 'sheet' in v;
export const STRIPS = [...bodies.flatMap((b) => Object.values(b)).filter(isStrip), ...Object.values(BURST_ART)];
/** What must be ready before the title screen shows. Strips load during it. */
export const PRELOAD = [
  ...bodies.flatMap((b) => [b.still, b.running]), ...Object.values(SHOT_ART), ...Object.values(SKIN), ...Object.values(UI_ART),
].filter(Boolean) as number[];
