import type { Weather } from '../game/types';
/** How hard the wind blows: lean in degrees, and seconds per sway. */
export const WIND: Record<Weather, [number, number]> = {
  clear: [9, 2.6], fog: [5, 3.6], heatwave: [6, 3.4], rain: [13, 1.7], 'toxic-rain': [13, 1.8], thunderstorm: [20, 1.1], sandstorm: [24, 0.9], blizzard: [20, 1.1],
};
/** The border between two colors fades over this many tiles. */
export const FADE = 1.2;
