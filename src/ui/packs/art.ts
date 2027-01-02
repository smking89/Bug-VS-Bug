// Pictures of the pack opening. They are painted for this screen only and live in assets/packs.
import type { ImageSourcePropType } from 'react-native';
import type { Strip } from '../../art';
import type { Rarity } from './types';

/** A sealed pack in two pieces: the strip above the tear, cut into slices that curl up one by one, and the rest. */
export interface PackArt { body: ImageSourcePropType; strip: Strip; /** Width over height. */ ratio: number; /** How much of the screen's height it may take. */ tall: number; /** And of its width. */ wide: number }
const SLICES = 12;
const strip = (sheet: ImageSourcePropType): Strip => ({ sheet, frames: SLICES, fps: 1 });
export const PACKS: Record<'mini' | 'booster' | 'jumbo', PackArt> = {
  mini: { body: require('../../../assets/packs/mini-body.webp'), strip: strip(require('../../../assets/packs/mini-strip.webp')), ratio: 393 / 900, tall: 0.56, wide: 0.5 },
  booster: { body: require('../../../assets/packs/booster-body.webp'), strip: strip(require('../../../assets/packs/booster-strip.webp')), ratio: 487 / 900, tall: 0.66, wide: 0.68 },
  jumbo: { body: require('../../../assets/packs/jumbo-body.webp'), strip: strip(require('../../../assets/packs/jumbo-strip.webp')), ratio: 588 / 900, tall: 0.66, wide: 0.8 },
};
/** How far down a pack the tear runs, and how tall the strip picture is, as parts of the pack's height. */
export const TEAR = 0.078, STRIP_TALL = 0.1;
export const BOX = { box: require('../../../assets/packs/box.webp'), lid: require('../../../assets/packs/lid.webp'), ratio: 900 / 394, lidRatio: 898 / 329 };
export const BACK = require('../../../assets/packs/back.webp');
/** The logo's own crown, cut from it. Never a newly painted one. */
export const CROWN = { image: require('../../../assets/packs/crown.webp'), ratio: 790 / 545 };
export const BACKDROP = require('../../../assets/packs/bg.jpg');
/** The light that comes out of the tear. Painted white, colored by the best card when the pack gives it away. */
export const CRACK = require('../../../assets/packs/crack.webp');
/** A glow around a card, a little larger than the card itself. */
export const EDGE: Record<Rarity, ImageSourcePropType> = {
  N: require('../../../assets/packs/edge-N.webp'), R: require('../../../assets/packs/edge-R.webp'), SR: require('../../../assets/packs/edge-SR.webp'),
  SSR: require('../../../assets/packs/edge-SSR.webp'), UR: require('../../../assets/packs/edge-UR.webp'),
};
export const COLOR: Record<Rarity, string> = { N: '#e8ecf2', R: '#4fa8ff', SR: '#c05cff', SSR: '#ffb52e', UR: '#ff2f3c' };

export const FX = {
  /** Dust where something lands. */
  land: { sheet: require('../../../assets/packs/fx-land.webp'), frames: 11, fps: 20, cols: 6 },
  /** Blue sparks of an R card. */
  blue: { sheet: require('../../../assets/packs/fx-blue.webp'), frames: 8, fps: 20, cols: 4 },
  /** Crystal that grows over an SR card and shatters. */
  crystal: { sheet: require('../../../assets/packs/fx-crystal.webp'), frames: 8, fps: 8, cols: 4 },
  /** Molten gold that pours over an SSR card and bursts. */
  gold: { sheet: require('../../../assets/packs/fx-gold.webp'), frames: 8, fps: 8, cols: 4 },
  /** A UR card: a knot of crimson light, the bolt that strikes, and the burst on the ground. */
  knot: { sheet: require('../../../assets/packs/fx-knot.webp'), frames: 4, fps: 5 },
  redbolt: { sheet: require('../../../assets/packs/fx-redbolt.webp'), frames: 5, fps: 10 },
  burst: { sheet: require('../../../assets/packs/fx-burst.webp'), frames: 8, fps: 8, cols: 4 },
} satisfies Record<string, Strip>;
