// Pictures of the arena duel. They are painted for this screen only and live in assets/arena.
import type { ImageSourcePropType } from 'react-native';
import type { Art, Strip } from '../../art';
import type { PowerId } from '../../game/arena';

/** The arena fills a phone held upright. Everything on this screen is placed on 360 by 780 points. */
export const SCREEN = { w: 360, h: 780 };
/** The painting, where it sits on the screen, and its floor: left, right, far edge, near edge. */
export const STUMP = { image: require('../../../assets/arena/stump.jpg') as ImageSourcePropType, at: [-39.4, 0, 438.75, 780], floor: [22, 342, 142, 546] };
/** Arena skins: the whole picture changes, the floor stays where it is. Gates are not painted into these; a fortress is drawn over each end. */
export const ARENAS = {
  stump: { name: 'Stump', image: STUMP.image, glow: null, gates: true },
  'moonlit-temple': { name: 'Moonlit Temple', image: require('../../../assets/arena/skins/arena-moonlit-temple.jpg'), glow: require('../../../assets/arena/skins/ov-moonlit-rune-glow.webp'), gates: false },
  'glass-palace': { name: 'Glass Palace', image: require('../../../assets/arena/skins/arena-glass-palace.jpg'), glow: null, gates: false },
  'frozen-lake': { name: 'Frozen Lake', image: require('../../../assets/arena/skins/arena-frozen-lake.jpg'), glow: null, gates: false },
} satisfies Record<string, { name: string; image: ImageSourcePropType; /** A layer of light that pulses over the arena. */ glow: ImageSourcePropType | null; /** Its gates are part of the painting. */ gates: boolean }>;
export type ArenaId = keyof typeof ARENAS;
/** Fortress gates, with their place on the 1152 by 2048 arena picture: left, top, width, height. Your end is at the bottom; not every gate has a rival's end yet. */
export const FORTS = {
  'frozen-fortress': { name: 'Frozen Fortress', you: { image: require('../../../assets/arena/skins/fort-frozen-fortress-player.webp'), box: [296, 1356, 560, 524] }, foe: { image: require('../../../assets/arena/skins/fort-frozen-fortress-rival.webp'), box: [356, -35, 440, 415] } },
  'glass-gate': { name: 'Glass Gate', you: { image: require('../../../assets/arena/skins/fort-glass-gate-player.webp'), box: [296, 1295, 560, 585] }, foe: null },
  'moonlit-gate': { name: 'Moonlit Gate', you: { image: require('../../../assets/arena/skins/fort-moonlit-gate-player.webp'), box: [296, 1361, 560, 519] }, foe: null },
  'honeycomb-hive': { name: 'Honeycomb Hive', you: { image: require('../../../assets/arena/skins/fort-honeycomb-hive-player.webp'), box: [296, 1405, 560, 475] }, foe: null },
  'obsidian-keep': { name: 'Obsidian Keep', you: { image: require('../../../assets/arena/skins/fort-obsidian-keep-player.webp'), box: [316, 1342, 520, 538] }, foe: null },
  'guardian-gate': { name: 'Guardian Gate', you: { image: require('../../../assets/arena/skins/fort-guardian-gate-player.webp'), box: [296, 1284, 560, 596] }, foe: null },
} satisfies Record<string, { name: string; you: { image: ImageSourcePropType; box: number[] }; foe: { image: ImageSourcePropType; box: number[] } | null }>;
export type FortId = keyof typeof FORTS;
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

/** The fans' banners: the game's painted flags without their horned tops, yours turned green. */
export const FLAG: Record<'you' | 'foe', Strip> = {
  you: { sheet: require('../../../assets/arena/flag-you.webp'), frames: 20, fps: 14, cols: 6 },
  foe: { sheet: require('../../../assets/arena/flag-foe.webp'), frames: 20, fps: 14, cols: 6 },
};
