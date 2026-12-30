// Everything that flashes, flies or splashes. Each effect is a record of what happened and
// when; its picture is worked out from the battle clock, so nothing here keeps state.
import { Image, View } from 'react-native';
import { Art, artOf, BURST_ART, BurstId, DEBRIS, ENEMY_ART, POPS, SKIN } from '../art';
import type { BugId, EnemyId } from '../game/data';
import { T } from './kit';
import { muzzleOf, Sprite, StripView } from './Sprite';

interface At {
  at: number; lane: number; x: number;
  /** Happens where this bug's shots leave it, instead of at its middle. */
  muzzle?: { id: BugId; level: number };
}
export type Fx = At & (
  | { kind: 'burst'; art: BurstId; scale?: number }
  | { kind: 'text'; text: string; color: string }
  /** Pieces of shell or drops of slime flying off. */
  | { kind: 'bits'; seed: number; n: number; of: keyof typeof DEBRIS; power: number }
  /** One painted splash or flash, growing out of a point. */
  | { kind: 'pop'; art: keyof typeof POPS; size: number; turn?: number }
  | { kind: 'ring'; color: string; size: number }
  | { kind: 'flyer'; id: BugId; level: number; toLane: number; toX: number }
  | { kind: 'coin' }
  | { kind: 'enemy-corpse'; id: EnemyId; trampled: boolean }
  | { kind: 'unit-corpse'; id: BugId; level: number }
);
export const FX_LIFE: Record<Fx['kind'], number> = {
  burst: 0.4, text: 0.9, bits: 0.85, ring: 0.35, pop: 0.3, flyer: 0.22, coin: 0.7, 'enemy-corpse': 0.9, 'unit-corpse': 0.9,
};
export const SHELL: Record<EnemyId, keyof typeof DEBRIS> = {
  fly: 'red', 'crimson-hornet': 'red', 'stag-beetle': 'red', 'shield-termite': 'gold', 'black-widow': 'red', 'armored-rhino': 'gold',
};

const noise = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

export function FxView({ f, now, size, u, spot, enemyScale }: {
  f: Fx; now: number; size: number; u: number;
  spot: (lane: number, x: number) => { left: number; ground: number };
  enemyScale: Record<EnemyId, number>;
}) {
  const t = Math.min(1, Math.max(0, (now - f.at) / FX_LIFE[f.kind]));
  if (now < f.at) return null;
  const out = f.muzzle && muzzleOf(artOf(f.muzzle.id, f.muzzle.level), size);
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
        <View pointerEvents="none" style={{ position: 'absolute', left: p.left - d / 2, top: (f.art === 'dust' ? p.ground - size * 0.1 : mid) - d / 2, opacity: 1 - t * t }}>
          <StripView strip={strip} clock={t * (strip.frames / strip.fps)} size={d} once />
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
            const d = Math.round((f.of === 'slime' ? 9 + c * 9 : 22 + c * 30) * u * Math.min(1.4, 0.55 + f.power * 0.5));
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
    case 'pop': {
      const d = size * f.size * (0.35 + 0.65 * (1 - (1 - t) ** 3));
      return <Image source={POPS[f.art]} fadeDuration={0} resizeMode="contain" style={{ position: 'absolute', left: p.left - d / 2, top: mid - d / 2, width: d, height: d, opacity: 1 - t ** 3, transform: [{ rotate: `${f.turn ?? 0}deg` }] }} />;
    }
    case 'flyer': {
      const q = spot(f.toLane, f.toX);
      const k = t * t;
      return (
        <View pointerEvents="none" style={{ position: 'absolute', left: p.left + (q.left - p.left) * k - size / 2, top: p.ground + (q.ground - p.ground) * k - size * 0.94 - Math.sin(t * Math.PI) * 50 * u, opacity: 1 - t * 0.4, transform: [{ scale: 1 - t * 0.45 }, { rotate: `${t * 200}deg` }] }}>
          <Sprite art={artOf(f.id, f.level)} pose="idle" clock={0} size={size} />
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
    case 'unit-corpse': return <Corpse art={artOf(f.id, f.level)} side={-1} thrown={false} s={t * FX_LIFE[f.kind]} t={t} size={size} p={p} u={u} />;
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
