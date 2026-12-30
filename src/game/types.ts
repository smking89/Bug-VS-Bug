// Habitat types and weather. Shared by both sides.
export const TYPES = [
  'grassland', 'desert', 'snow', 'forest', 'swamp', 'volcanic', 'water', 'electric', 'earth', 'metal', 'toxic', 'wind',
] as const;
export type Habitat = (typeof TYPES)[number];

/** Attacks of this type hit these types harder. The reverse attack is resisted. */
export const STRONG_AGAINST: Record<Habitat, Habitat[]> = {
  grassland: ['water', 'earth'],
  desert: ['electric', 'toxic'],
  snow: ['grassland', 'desert', 'wind'],
  forest: ['water', 'earth'],
  swamp: ['water', 'electric'],
  volcanic: ['grassland', 'forest', 'snow', 'metal'],
  water: ['volcanic', 'desert'],
  electric: ['water', 'wind', 'metal'],
  earth: ['electric', 'volcanic', 'toxic'],
  metal: ['snow', 'forest'],
  toxic: ['grassland', 'forest', 'swamp'],
  wind: ['swamp', 'grassland', 'desert'],
};
const STRONG = 1.5;
const RESISTED = 0.67;

/** Damage multiplier: the attacker uses whichever of its types works best. */
export function matchup(attacker: readonly Habitat[], defender: readonly Habitat[]) {
  return Math.max(...attacker.map((a) => {
    let m = 1;
    for (const d of defender) {
      if (STRONG_AGAINST[a].includes(d)) m *= STRONG;
      else if (STRONG_AGAINST[d].includes(a)) m *= RESISTED;
    }
    return m;
  }));
}

export type Weather = 'clear' | 'rain' | 'sandstorm' | 'blizzard' | 'heatwave' | 'thunderstorm' | 'fog' | 'toxic-rain';
export const WEATHER: Record<Weather, { name: string; helps: Habitat[]; hurts: Habitat[] }> = {
  clear: { name: 'Clear skies', helps: ['grassland', 'forest'], hurts: [] },
  rain: { name: 'Rain', helps: ['water', 'electric', 'swamp'], hurts: ['volcanic', 'desert'] },
  sandstorm: { name: 'Sandstorm', helps: ['desert', 'earth'], hurts: ['water', 'electric'] },
  blizzard: { name: 'Blizzard', helps: ['snow', 'metal'], hurts: ['grassland', 'desert'] },
  heatwave: { name: 'Heatwave', helps: ['volcanic', 'desert'], hurts: ['snow', 'water'] },
  thunderstorm: { name: 'Thunderstorm', helps: ['electric', 'wind'], hurts: ['earth', 'metal'] },
  fog: { name: 'Fog', helps: ['forest', 'swamp', 'toxic'], hurts: ['wind', 'electric'] },
  'toxic-rain': { name: 'Toxic rain', helps: ['toxic', 'swamp'], hurts: ['grassland', 'forest'] },
};
export const WEATHERS = Object.keys(WEATHER) as Weather[];
const HELP = 1.25;
const HURT = 0.9;

/** A helped type wins over a hurt one, so two-type bugs are never punished for variety. */
export function weatherBoost(weather: Weather, types: readonly Habitat[]) {
  const w = WEATHER[weather];
  if (types.some((t) => w.helps.includes(t))) return HELP;
  if (types.some((t) => w.hurts.includes(t))) return HURT;
  return 1;
}
