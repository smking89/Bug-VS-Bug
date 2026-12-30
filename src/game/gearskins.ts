// Skins for weapons and armor: looks only. Names, prices and how each one plays are in src/data/gear-skins.json.
import list from '../data/gear-skins.json';
import type { GearKind } from './gear';

/** What makes a skin special, as the shop tells it. */
export type SkinKind = 'standard' | 'glowing' | 'see-through' | 'moving' | 'reactive' | 'evolving' | 'shape' | 'sound';
export const KIND_NAME: Record<SkinKind, string> = { standard: 'Standard', glowing: 'Glows', 'see-through': 'See-through', moving: 'Moves', reactive: 'Reacts', evolving: 'Evolves', shape: 'New shape', sound: 'Own sound and sparks' };
export type GearSkinId = keyof typeof list;
export interface GearSkin {
  name: string; kind: SkinKind; price: number; note: string;
  /** What its frames are: a loop, day then night, cold to hot, or each stage it grows through. One picture if left out. */
  play?: 'loop' | 'night' | 'heat' | 'grow';
  /** Frames in each of those parts. */ steps?: number;
  /** Enemies a bug has to beat for the next stage. */ at?: number[];
  /** What its hits add: a painted effect and a sound. */ burst?: string; sounds?: string[];
}
export const GEAR_SKINS = list as Record<GearSkinId, GearSkin>;
export const GEAR_SKIN_IDS = Object.keys(GEAR_SKINS) as GearSkinId[];
/** The skin on each kind of item, the same for the whole team. */
export type Dressed = Partial<Record<GearKind, GearSkinId>>;

/** What a bug has done in this battle, for skins that show it. */
export interface Fame { beaten?: number; heat?: number; heatAt?: number }
/** Seconds until a skin at its hottest has gone cold. */
const COOLS = 14;
export const heatOf = (f: Fame, now: number) => Math.max(0, (f.heat ?? 0) - (now - (f.heatAt ?? 0)) / COOLS);
export function warmUp(f: Fame, now: number, by: number) { f.heat = Math.min(1, heatOf(f, now) + by); f.heatAt = now; }
export function countBeaten(f: Fame, now: number) { f.beaten = (f.beaten ?? 0) + 1; warmUp(f, now, 0.36); }
/** Two bugs that become one keep what both have done. */
export const together = (a: Fame, b: Fame, now: number): Fame => ({ beaten: (a.beaten ?? 0) + (b.beaten ?? 0), heat: Math.max(heatOf(a, now), heatOf(b, now)), heatAt: now });
export const stageOf = (skin: GearSkin, beaten = 0) => (skin.at ?? []).filter((n) => beaten >= n).length;

/** Which frame of a skin's sheet shows. */
export function skinFrame(id: GearSkinId, frames: number, now: number, night: boolean, fame: Fame = {}) {
  const skin = GEAR_SKINS[id], n = skin.steps ?? frames;
  switch (skin.play) {
    case 'loop': return Math.floor(now * 9) % frames;
    case 'night': return (night ? n : 0) + (Math.floor(now * 5) % n);
    case 'heat': { const hot = heatOf(fame, now), level = Math.min(3, Math.ceil(hot * 3 - 0.05)); return level * n + (Math.floor(now * (5 + level * 3)) % n); }
    // A shine runs over it now and then.
    case 'grow': return stageOf(skin, fame.beaten) * n + (now % 3 < 0.4 ? Math.floor((now % 3) * 10) % n : 0);
    default: return 0;
  }
}
