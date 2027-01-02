// Pictures of the arena duel. They are painted for this screen only and live in assets/arena.
import type { ImageSourcePropType } from 'react-native';
import type { Art, Strip } from '../../art';
import type { PowerId } from '../../game/arena';

/** The arena fills a phone held upright. Everything on this screen is placed on 360 by 780 points. */
export const SCREEN = { w: 360, h: 780 };
/** The painting, where it sits on the screen, and its floor: left, right, far edge, near edge. */
export const STUMP = { image: require('../../../assets/arena/stump.jpg') as ImageSourcePropType, at: [-39.4, 0, 438.75, 780], floor: [22, 342, 142, 546] };
export const UI = {
  /** The bar at the top: your name and hearts on the left, the round in the middle, the rival on the right. */
  board: require('../../../assets/arena/sb.webp'),
  heart: { you: require('../../../assets/arena/heart-you.webp'), foe: require('../../../assets/arena/heart-foe.webp'), empty: require('../../../assets/arena/heart-empty.webp') },
  grave: require('../../../assets/arena/grave.webp'),
  eye: require('../../../assets/arena/eye.webp'),
  green: require('../../../assets/arena/btn-green.webp'),
  /** The second button: black stone, so gold words read well on it. (Named gold from its first, horned picture.) */
  gold: require('../../../assets/arena/btn-dark.webp'),
  /** The plate the timer and a leader's health sit in, and the pause button. */
  bar: require('../../../assets/arena/bar.webp'),
  pause: require('../../../assets/arena/pause.webp'),
  deck: require('../../../assets/arena/deck.webp'),
  powerFrame: require('../../../assets/arena/frame-power.webp'),
  powerScene: require('../../../assets/arena/scene-power.jpg'),
} satisfies Record<string, ImageSourcePropType | Record<string, ImageSourcePropType>>;
export const POWER_ART: Record<PowerId, ImageSourcePropType> = {
  quake: require('../../../assets/arena/power-quake.webp'), rush: require('../../../assets/arena/power-rush.webp'), revive: require('../../../assets/arena/power-revive.webp'),
};
export const GREEN = '#7ed03a', RED = '#ee4a38', GOLD = '#ffd86a', CREAM = '#f3ead2';

/** The four Royals, painted for the arena: they stand, walk, strike softly and raise their banner for an order. */
export const ROYAL_ART: Record<string, Art & { order: Strip }> = {
  'royal-ant': { still: require('../../../assets/arena/royals/ant.webp'), idle: { sheet: require('../../../assets/arena/royals/ant_idle.webp'), frames: 16, fps: 12, cols: 6 }, walk: { sheet: require('../../../assets/arena/royals/ant_walk.webp'), frames: 16, fps: 20, cols: 6 }, attack: { sheet: require('../../../assets/arena/royals/ant_attack.webp'), frames: 16, fps: 24, cols: 6, hit: 5 }, order: { sheet: require('../../../assets/arena/royals/ant_order.webp'), frames: 24, fps: 16, cols: 6, hit: 12 } },
  'royal-bee': { still: require('../../../assets/arena/royals/bee.webp'), idle: { sheet: require('../../../assets/arena/royals/bee_idle.webp'), frames: 16, fps: 12, cols: 6 }, walk: { sheet: require('../../../assets/arena/royals/bee_walk.webp'), frames: 16, fps: 20, cols: 6 }, attack: { sheet: require('../../../assets/arena/royals/bee_attack.webp'), frames: 16, fps: 24, cols: 6, hit: 5 }, order: { sheet: require('../../../assets/arena/royals/bee_order.webp'), frames: 24, fps: 16, cols: 6, hit: 12 } },
  'royal-beetle': { still: require('../../../assets/arena/royals/beetle.webp'), idle: { sheet: require('../../../assets/arena/royals/beetle_idle.webp'), frames: 16, fps: 12, cols: 6 }, walk: { sheet: require('../../../assets/arena/royals/beetle_walk.webp'), frames: 16, fps: 20, cols: 6 }, attack: { sheet: require('../../../assets/arena/royals/beetle_attack.webp'), frames: 16, fps: 24, cols: 6, hit: 5 }, order: { sheet: require('../../../assets/arena/royals/beetle_order.webp'), frames: 24, fps: 16, cols: 6, hit: 12 } },
  'royal-spider': { still: require('../../../assets/arena/royals/spider.webp'), idle: { sheet: require('../../../assets/arena/royals/spider_idle.webp'), frames: 16, fps: 12, cols: 6 }, walk: { sheet: require('../../../assets/arena/royals/spider_walk.webp'), frames: 16, fps: 20, cols: 6 }, attack: { sheet: require('../../../assets/arena/royals/spider_attack.webp'), frames: 16, fps: 24, cols: 6, hit: 5 }, order: { sheet: require('../../../assets/arena/royals/spider_order.webp'), frames: 24, fps: 16, cols: 6, hit: 12 } },
};
