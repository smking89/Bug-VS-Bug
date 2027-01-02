// The pictures of the home screen, the bottom bar and the shared stone plates.
import type { PlateColor } from '../plates';

export const PLATE: Record<PlateColor, number> = {
  emerald: require('../../../assets/home/plate-emerald.webp'),
  blue: require('../../../assets/home/plate-blue.webp'),
  purple: require('../../../assets/home/plate-purple.webp'),
  crimson: require('../../../assets/home/plate-crimson.webp'),
  black: require('../../../assets/home/plate-black.webp'),
  gold: require('../../../assets/home/plate-gold.webp'),
};
/** The light in the cracks of the gold plate and of the chosen tab: see-through pictures cut like their plates. */
export const GLOW_GOLD: number = require('../../../assets/home/glow-gold.webp');
export const GLOW_CHOSEN: number = require('../../../assets/home/glow-chosen.webp');

export const NAV_BAR: number = require('../../../assets/home/nav-bar.webp');
export const NAV_CHOSEN: number = require('../../../assets/home/nav-chosen.webp');
/** Icons with their width divided by their height. */
export const NAV_ICON = {
  shop: { image: require('../../../assets/home/icon-shop.webp') as number, ratio: 220 / 208 },
  cards: { image: require('../../../assets/home/icon-cards.webp') as number, ratio: 1 },
  home: { image: require('../../../assets/home/icon-home.webp') as number, ratio: 1 },
  packs: { image: require('../../../assets/home/icon-packs.webp') as number, ratio: 220 / 340 },
  friends: { image: require('../../../assets/home/icon-friends.webp') as number, ratio: 220 / 182 },
};

export const GEAR: number = require('../../../assets/home/gear.webp');
export const ARROW: number = require('../../../assets/home/arrow.webp');
export const GOLD_LINE: number = require('../../../assets/home/goldline.webp');
/** The Kingdom Pass tickets: the free one, and the premium one for players who have bought the pass. */
export const PASS_ICON: number = require('../../../assets/home/pass-ticket.webp');
export const PASS_ICON_PREMIUM: number = require('../../../assets/home/pass-ticket-premium.webp');

/** A mode's picture and its name in the logo's letters (width divided by height). */
export const MODE_ART = {
  arena: { picture: require('../../../assets/home/mode-arena.jpg') as number, word: require('../../../assets/home/word-arena-duel.webp') as number, ratio: 520 / 97 },
  map: { picture: require('../../../assets/home/mode-map.jpg') as number, word: require('../../../assets/home/word-kingdom-map.webp') as number, ratio: 520 / 90 },
  lawn: { picture: require('../../../assets/home/mode-lawn.jpg') as number, word: require('../../../assets/home/word-lawn-wars.webp') as number, ratio: 520 / 100 },
  zombie: { picture: require('../../../assets/home/mode-zombie.jpg') as number, word: null, ratio: 0 },
  team: { picture: require('../../../assets/home/mode-team.jpg') as number, word: require('../../../assets/home/word-team-deathmatch.webp') as number, ratio: 520 / 68 },
  daily: { picture: require('../../../assets/home/mode-daily.jpg') as number, word: require('../../../assets/home/word-daily-challenge.webp') as number, ratio: 520 / 72 },
};
