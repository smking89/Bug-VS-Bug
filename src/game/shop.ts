// What the shop sells. Everything is paid with coins earned by playing.
import { type Power, POWER_IDS, type UnitId } from './data';

export type SkinId = 'spitter-samurai' | 'spitter-cyber' | 'rhino-knight' | 'rhino-pirate' | 'weaver-pumpkin' | 'weaver-holiday'
  | 'scorpion-pharaoh' | 'scorpion-galaxy' | 'thorn-cowboy' | 'ant-legion' | 'mantis-ninja' | 'mantis-blossom';
export const SKINS: Record<SkinId, { name: string; bug: UnitId; price: number }> = {
  'ant-legion': { name: 'Legion Ants', bug: 'ant-swarm', price: 300 },
  'rhino-knight': { name: 'Knight Rhino', bug: 'rhino-beetle', price: 350 },
  'thorn-cowboy': { name: 'Outlaw Cannon', bug: 'thorn-cannon', price: 400 },
  'rhino-pirate': { name: 'Pirate Rhino', bug: 'rhino-beetle', price: 450 },
  'spitter-samurai': { name: 'Samurai Spitter', bug: 'spitter', price: 450 },
  'weaver-pumpkin': { name: 'Pumpkin Weaver', bug: 'web-weaver', price: 500 },
  'weaver-holiday': { name: 'Frostbite Weaver', bug: 'web-weaver', price: 500 },
  'scorpion-pharaoh': { name: 'Pharaoh Scorpion', bug: 'glow-scorpion', price: 600 },
  'spitter-cyber': { name: 'Cyber Spitter', bug: 'spitter', price: 700 },
  'mantis-blossom': { name: 'Blossom Mantis', bug: 'blade-mantis', price: 800 },
  'mantis-ninja': { name: 'Shadow Mantis', bug: 'blade-mantis', price: 900 },
  'scorpion-galaxy': { name: 'Galaxy Scorpion', bug: 'glow-scorpion', price: 1200 },
};
export const SKIN_IDS = Object.keys(SKINS) as SkinId[];
export const POWER_PRICE = [40, 110, 300];
export const POWER_STOCK: Power[] = ([1, 2, 3] as const).flatMap((tier) => POWER_IDS.map((id) => ({ id, tier })));

/** Coins for playing: something for every wave held, more for later waves, and a bonus for winning. */
export const START_COINS = 100;
export const coinsForWave = (wave: number) => 10 + Math.min(wave, 20) * 2;
export const WIN_COINS = 150;
export const LESSON_COINS = 50;
