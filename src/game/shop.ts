// What the shop sells. Everything is paid with coins earned by playing.
import { type Power, POWER_GIFTS, type UnitId } from './data';

export type SkinId = 'spitter-samurai' | 'spitter-cyber' | 'rhino-knight' | 'rhino-pirate' | 'weaver-pumpkin' | 'weaver-holiday'
  | 'scorpion-pharaoh' | 'scorpion-galaxy' | 'thorn-cowboy' | 'ant-legion' | 'mantis-ninja' | 'mantis-blossom';
/** `burst` and `sounds` are what its hits add. */
export const SKINS: Record<SkinId, { name: string; bug: UnitId; price: number; burst?: string; sounds?: string[] }> = {
  'ant-legion': { name: 'Legion Ants', bug: 'ant-swarm', price: 300 },
  'rhino-knight': { name: 'Knight Rhino', bug: 'rhino-beetle', price: 350 },
  'thorn-cowboy': { name: 'Outlaw Cannon', bug: 'thorn-cannon', price: 400 },
  'rhino-pirate': { name: 'Pirate Rhino', bug: 'rhino-beetle', price: 450, burst: 'explosion-small' },
  'spitter-samurai': { name: 'Samurai Spitter', bug: 'spitter', price: 450 },
  'weaver-pumpkin': { name: 'Pumpkin Weaver', bug: 'web-weaver', price: 500 },
  'weaver-holiday': { name: 'Frostbite Weaver', bug: 'web-weaver', price: 500, burst: 'impact-frost-moth', sounds: ['hit_ice'] },
  'scorpion-pharaoh': { name: 'Pharaoh Scorpion', bug: 'glow-scorpion', price: 600, burst: 'impact-dune-antlion' },
  'spitter-cyber': { name: 'Cyber Spitter', bug: 'spitter', price: 700, burst: 'impact-volt-dragonfly', sounds: ['hit_electric'] },
  'mantis-blossom': { name: 'Blossom Mantis', bug: 'blade-mantis', price: 800 },
  'mantis-ninja': { name: 'Shadow Mantis', bug: 'blade-mantis', price: 900, burst: 'impact-slash' },
  'scorpion-galaxy': { name: 'Galaxy Scorpion', bug: 'glow-scorpion', price: 1200, burst: 'impact-crystal-scorpion', sounds: ['hit_crystal'] },
};
export const SKIN_IDS = Object.keys(SKINS) as SkinId[];
/** Coats dress the whole team at once. A bug wearing a skin of its own keeps that on. Glass cracks as the bug is hurt. */
export type CoatId = 'glass-clear' | 'glass-stained' | 'glass-smoke' | 'glass-prism' | 'jelly';
export const COATS: Record<CoatId, { name: string; note: string; price: number }> = {
  jelly: { name: 'Jelly Team', note: 'Every normal bug turns to wobbly jelly.', price: 1000 },
  'glass-clear': { name: 'Clear Glass Team', note: 'Every normal bug turns to glass that cracks when hurt.', price: 1200 },
  'glass-smoke': { name: 'Smoked Glass Team', note: 'Dark glass that cracks when hurt.', price: 1400 },
  'glass-stained': { name: 'Stained Glass Team', note: 'Church window colors. Cracks when hurt.', price: 1600 },
  'glass-prism': { name: 'Prism Glass Team', note: 'Rainbow glass that cracks when hurt.', price: 2000 },
};
export const COAT_IDS = Object.keys(COATS) as CoatId[];
/** Boards change the ground every battle is fought on. */
export type BoardId = 'autumn' | 'desert' | 'forge' | 'snow' | 'swamp' | 'volcanic' | 'neon' | 'crystal' | 'candy' | 'jelly' | 'glass';
export const BOARDS: Record<BoardId, { name: string; note: string; price: number }> = {
  autumn: { name: 'Red Autumn', note: 'Fight on fallen maple leaves.', price: 300 },
  desert: { name: 'Cracked Desert', note: 'Sun-baked clay and dry straw.', price: 350 },
  swamp: { name: 'Dark Swamp', note: 'Black roots and deep moss.', price: 400 },
  snow: { name: 'Frozen Lake', note: 'Snow and cracked blue ice.', price: 500 },
  forge: { name: 'Iron Forge', note: 'Scorched steel plates.', price: 600 },
  volcanic: { name: 'Lava Field', note: 'Glowing lava under black rock.', price: 800 },
  candy: { name: 'Candy Land', note: 'Sweet, sticky and full of enemies.', price: 900 },
  crystal: { name: 'Crystal Cave', note: 'Glittering gems deep underground.', price: 1000 },
  jelly: { name: 'Jelly Garden', note: 'Wobbly tiles that shine like dessert.', price: 1100 },
  neon: { name: 'Neon City', note: 'Lights that never go out.', price: 1200 },
  glass: { name: 'Glass House', note: 'Polished panes from fence to fence.', price: 1400 },
};
export const BOARD_IDS = Object.keys(BOARDS) as BoardId[];
/** Effects change how beaten enemies go out. `burst` names the painted sheet.
 * Not on sale until they are repainted: save.ts gives back what was paid for them. */
export const EFFECTS_ON_SALE = false;
export type EffectId = 'frost' | 'lightning' | 'crystal' | 'magma' | 'toxic' | 'tide';
export const EFFECTS: Record<EffectId, { name: string; note: string; price: number; burst: `impact-${'tide-strider' | 'toxic-caterpillar' | 'frost-moth' | 'magma-beetle' | 'volt-dragonfly' | 'crystal-scorpion'}` }> = {
  tide: { name: 'Splash Out', note: 'Beaten enemies burst into a wave.', price: 250, burst: 'impact-tide-strider' },
  toxic: { name: 'Toxic Pop', note: 'Beaten enemies pop in a poison cloud.', price: 300, burst: 'impact-toxic-caterpillar' },
  frost: { name: 'Ice Shatter', note: 'Beaten enemies shatter like ice.', price: 400, burst: 'impact-frost-moth' },
  magma: { name: 'Eruption', note: 'Beaten enemies go up in lava.', price: 500, burst: 'impact-magma-beetle' },
  lightning: { name: 'Thunder Strike', note: 'Beaten enemies are struck by lightning.', price: 600, burst: 'impact-volt-dragonfly' },
  crystal: { name: 'Crystal Break', note: 'Beaten enemies break into crystals.', price: 800, burst: 'impact-crystal-scorpion' },
};
export const EFFECT_IDS = Object.keys(EFFECTS) as EffectId[];
export const POWER_PRICE = [40, 110, 300];
export const POWER_STOCK: Power[] = ([1, 2, 3] as const).flatMap((tier): Power[] => POWER_GIFTS.map((id) => ({ id, tier }))).concat({ id: 'nuke', tier: 1 });
export const NUKE_PRICE = 400;
export const priceOf = (p: Power) => (p.id === 'nuke' ? NUKE_PRICE : POWER_PRICE[p.tier - 1]);


/** Coins for playing: something for every wave held, more for later waves, and a bonus for winning. */
export const START_COINS = 100;
export const coinsForWave = (wave: number) => 10 + Math.min(wave, 20) * 2;
export const WIN_COINS = 150;
export const LESSON_COINS = 50;
