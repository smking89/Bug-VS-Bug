// Everything that flashes, flies or splashes. Each effect is a record of what happened and
// when; its picture is worked out from the battle clock, so nothing here keeps state.
// paint.ts draws them.
import type { Gear, Worn } from '../game/gear';
import { BURST_ART, type BurstId, type DEBRIS } from '../art';
import type { BugId, Build, EnemyId } from '../game/data';

interface At {
  at: number; lane: number; x: number;
  /** Happens where this bug's shots leave it, instead of at its middle. */
  muzzle?: { id: BugId; level: number };
  /** Belongs to a bug that faces the other way. */
  flip?: boolean;
}
export type Fx = At & (
  /** A painted effect, played once. Muzzle blasts start at the bug's muzzle and point right. */
  | { kind: 'burst'; art: BurstId; scale?: number; /** From a weapon's barrel, not the bug's own. */ blast?: boolean }
  /** A scythe swung through its lanes. */
  | { kind: 'swing'; gear: Gear }
  | { kind: 'text'; text: string; color: string }
  /** Pieces of shell flying off. */
  | { kind: 'bits'; seed: number; n: number; of: keyof typeof DEBRIS; power: number }
  | { kind: 'flyer'; id: BugId; level: number; toLane: number; toX: number }
  | { kind: 'coin' }
  /** Splinters off a glass bug. */
  | { kind: 'chips' }
  /** A glowing crack along a whole lane. */
  | { kind: 'crack' }
  /** Light from a bug to the far end of its lane. */
  | { kind: 'beam'; id: BugId; level: number }
  /** The lawn goes dark behind the bugs for a moment. */
  | { kind: 'dusk'; color: string }
  /** A wall of wind that runs down a lane. */
  | { kind: 'gale' }
  /** The nuke: falling, going off, and the burnt grass that grows back. */
  | { kind: 'bomb' } | { kind: 'mushroom' } | { kind: 'scorch' }
  | { kind: 'enemy-corpse'; id: EnemyId; trampled: boolean; risen?: boolean; was?: { id: BugId; level: number }; build?: Build }
  | { kind: 'unit-corpse'; id: BugId; level: number; gear?: Worn; beaten?: number; /** Longer for glass and jelly, which break apart. */ life?: number }
);
export const FX_LIFE: Record<Fx['kind'], number> = {
  burst: 0.4, swing: 0.34, beam: 0.45, text: 0.9, bits: 0.85, flyer: 0.22, coin: 0.7, chips: 0.42, crack: 1.5, gale: 0.8, bomb: 1.3, mushroom: 1.34, dusk: 1.1, scorch: 9, 'enemy-corpse': 0.9, 'unit-corpse': 0.9,
};
/** How long an effect lasts. A painted one lasts as long as its frames. */
export const lifeOf = (f: Fx) => (f.kind === 'burst' ? BURST_ART[f.art].frames / BURST_ART[f.art].fps : f.kind === 'unit-corpse' && f.life ? f.life : FX_LIFE[f.kind]);
/** Painted standing on the ground, so they are drawn on the lane instead of around the bug's middle. */
export const GROUNDED: BurstId[] = ['dust', 'land', 'evolve', 'death-enemy', 'death-unit', 'zombie-rise', 'impact-glow-scorpion', 'impact-crystal-scorpion', 'impact-twin-bombard'];
export const SHELL: Record<EnemyId, keyof typeof DEBRIS> = {
  fly: 'red', 'crimson-hornet': 'red', 'stag-beetle': 'red', 'shield-termite': 'gold', 'black-widow': 'red', 'armored-rhino': 'gold', 'spring-flea': 'red', 'spike-locust': 'gold', 'tin-roach': 'gold', 'blood-tick': 'red', gnat: 'red', mite: 'gold', skater: 'red', 'boss-hornet-queen': 'red', 'boss-tyrant': 'gold', 'boss-goliath-stag': 'gold',
};

export const noise = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
