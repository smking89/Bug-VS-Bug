// Everything that flashes, flies or splashes. Each effect is a record of what happened and
// when; its picture is worked out from the battle clock, so nothing here keeps state.
import { Image, View } from 'react-native';
import { Art, wornArt, BURST_ART, BurstId, DEBRIS, ENEMY_ART, GROUND_CRACK, SKIN } from '../art';
import type { BugId, EnemyId } from '../game/data';
import { T } from './kit';
import { muzzleOf, Sprite, StripView } from './Sprite';

interface At {
  at: number; lane: number; x: number;
  /** Happens where this bug's shots leave it, instead of at its middle. */
  muzzle?: { id: BugId; level: number };
}
export type Fx = At & (
  /** A painted effect, played once. Muzzle blasts start at the bug's muzzle and point right. */
  | { kind: 'burst'; art: BurstId; scale?: number }
  | { kind: 'text'; text: string; color: string }
  /** Pieces of shell flying off. */
  | { kind: 'bits'; seed: number; n: number; of: keyof typeof DEBRIS; power: number }
  | { kind: 'ring'; color: string; size: number }
  | { kind: 'flyer'; id: BugId; level: number; toLane: number; toX: number }
  | { kind: 'coin' }
  /** A glowing crack along a whole lane. */
  | { kind: 'crack' }
  | { kind: 'enemy-corpse'; id: EnemyId; trampled: boolean }
  | { kind: 'unit-corpse'; id: BugId; level: number }
);
export const FX_LIFE: Record<Fx['kind'], number> = {
  burst: 0.4, text: 0.9, bits: 0.85, ring: 0.35, flyer: 0.22, coin: 0.7, crack: 1.5, 'enemy-corpse': 0.9, 'unit-corpse': 0.9,
};
/** How long an effect lasts. A painted one lasts as long as its frames. */
export const lifeOf = (f: Fx) => (f.kind === 'burst' ? BURST_ART[f.art].frames / BURST_ART[f.art].fps : FX_LIFE[f.kind]);
/** Painted standing on the ground, so they are drawn on the lane instead of around the bug's middle. */
const GROUNDED: BurstId[] = ['dust', 'land', 'evolve', 'death-enemy', 'death-unit', 'impact-glow-scorpion', 'impact-crystal-scorpion', 'impact-twin-bombard'];
export const SHELL: Record<EnemyId, keyof typeof DEBRIS> = {
  fly: 'red', 'crimson-hornet': 'red', 'stag-beetle': 'red', 'shield-termite': 'gold', 'black-widow': 'red', 'armored-rhino': 'gold',
};

const noise = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

export function FxView({ f, now, size, u, spot, enemyScale }: {
  f: Fx; now: number; size: number; u: number;
  spot: (lane: number, x: number) => { left: number; ground: number };
  enemyScale: Record<EnemyId, number>;
}) {
  const t = Math.min(1, Math.max(0, (now - f.at) / lifeOf(f)));
  if (now < f.at) return null;
  const out = f.muzzle && muzzleOf(wornArt(f.muzzle.id, f.muzzle.level), size);
  const base = spot(f.lane, f.x);
  const p = out ? { ...base, left: base.left + out.dx } : f.muzzle ? { ...base, left: base.left + size * 0.4 } : base;
  const mid = p.ground - (out ? out.up : size * 0.4);
  const disc = (d: number, y: number, style: object) => (
    <View pointerEvents="none" style={{ position: 'absolute', left: p.left - d / 2, top: y - d / 2, width: d, height: d, borderRadius: d, ...style }} />
  );
  switch (f.kind) {
    case 'burst': {
      const strip = BURST_ART[f.art];
      const d = Math.round(size * (f.scale ?? 0.6));
      return (
        <View pointerEvents="none" style={{ position: 'absolute', left: p.left - (f.art.startsWith('muzzle') ? d * 0.06 : d / 2), top: GROUNDED.includes(f.art) ? p.ground - d * 0.93 : mid - d / 2, opacity: 1 - t ** 6 }}>
          <StripView strip={strip} clock={t * (strip.frames / strip.fps)} size={d} once />
        </View>
      );
    }
    case 'crack': {
      const w = size * 6.2, open = Math.min(1, t * 7);
      return (
        <View pointerEvents="none" style={{ position: 'absolute', left: p.left - (w * 1.05) / 2, top: p.ground - w * 0.13, width: w * 1.05, height: w * 0.2, opacity: t < 0.6 ? 1 : (1 - t) / 0.4, transform: [{ scaleX: open }, { scaleY: 0.5 + open * 0.5 }] }}>
          <Image source={GROUND_CRACK} fadeDuration={0} resizeMode="stretch" style={{ width: '100%', height: '100%' }} />
        </View>
      );
    }
    case 'text': {
      const pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.6 : 1.2 - Math.min(0.2, (t - 0.15) * 2);
      return (
        <View pointerEvents="none" style={{ position: 'absolute', left: p.left - 110 * u, width: 220 * u, alignItems: 'center', top: p.ground - size * 0.95 - t * 34 * u, opacity: 1 - t ** 4, transform: [{ scale: pop }] }}>
          <T size={30} color={f.color} shade lines={1}>{f.text}</T>
        </View>
      );
    }
    case 'bits': {
      const s = t * FX_LIFE.bits;
      return (
        <View pointerEvents="none" style={{ position: 'absolute', left: p.left, top: mid }}>
          {Array.from({ length: f.n }, (_, i) => {
            const a = noise(f.seed + i), b = noise(f.seed + i * 3.7 + 1), c = noise(f.seed + i * 7.3 + 2);
            const vx = (a - 0.3) * 330 * f.power, vy = -(120 + b * 230) * f.power;
            const y = vy * s + 520 * s * s; // gravity
            const d = Math.round((22 + c * 30) * u * Math.min(1.4, 0.55 + f.power * 0.5));
            return (
              <View key={i} style={{ position: 'absolute', left: vx * s * u - d / 2, top: Math.min(y * u, size * 0.36) - d / 2, opacity: 1 - t ** 4, transform: [{ rotate: `${(a - 0.5) * 1400 * s}deg` }] }}>
                <StripView strip={DEBRIS[f.of]} clock={Math.floor(b * 8) + 0.5} size={d} />
              </View>
            );
          })}
        </View>
      );
    }
    case 'ring': return disc(size * f.size * (0.3 + 0.7 * Math.sqrt(t)), mid, { borderWidth: (1 - t) * 14 * u, borderColor: f.color });
    case 'flyer': {
      const q = spot(f.toLane, f.toX);
      const k = t * t;
      return (
        <View pointerEvents="none" style={{ position: 'absolute', left: p.left + (q.left - p.left) * k - size / 2, top: p.ground + (q.ground - p.ground) * k - size * 0.94 - Math.sin(t * Math.PI) * 50 * u, opacity: 1 - t * 0.4, transform: [{ scale: 1 - t * 0.45 }, { rotate: `${t * 200}deg` }] }}>
          <Sprite art={wornArt(f.id, f.level)} pose="idle" clock={0} size={size} />
        </View>
      );
    }
    case 'coin': {
      // The bounty flies to the Nectar counter in the top corner.
      const k = t * t * (3 - 2 * t);
      const d = 40 * u;
      return <Image source={SKIN.nectar} fadeDuration={0} style={{ position: 'absolute', left: p.left + (44 * u - p.left) * k - d / 2, top: mid + (46 * u - mid) * k - d / 2 - Math.sin(t * Math.PI) * 40 * u, width: d, height: d, opacity: t > 0.95 ? 0 : 1 }} />;
    }
    case 'enemy-corpse': return <Corpse art={ENEMY_ART[f.id]} side={1} thrown={f.trampled} s={t * FX_LIFE[f.kind]} t={t} size={Math.round(size * enemyScale[f.id])} p={p} u={u} />;
    case 'unit-corpse': return <Corpse art={wornArt(f.id, f.level)} side={-1} thrown={false} s={t * FX_LIFE[f.kind]} t={t} size={size} p={p} u={u} />;
  }
}

function Corpse({ art, side, thrown, s, t, size, p, u }: {
  art: Art; side: 1 | -1; thrown: boolean; s: number; t: number; size: number; p: { left: number; ground: number }; u: number;
}) {
  const played = !!art.death && !thrown;
  const knock = side * (thrown ? 420 : 40) * s * u;
  const lift = thrown ? (-620 * s + 900 * s * s) * u : 0;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute', left: p.left - size / 2, top: p.ground - size * 0.94, width: size, height: size, opacity: played ? 1 : 1 - t ** 3,
        transform: [{ translateX: knock }, { translateY: lift }, { rotate: thrown ? `${s * 900}deg` : played ? '0deg' : `${side * t * 80}deg` }],
      }}
    >
      <Sprite art={art} pose={thrown ? 'idle' : 'death'} clock={s} size={size} once flash={s < 0.06} />
    </View>
  );
}
