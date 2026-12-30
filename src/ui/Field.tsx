// The lawn and everything that moves on it. Redrawn every frame from the battle state.
import { memo } from 'react';
import { Image, Pressable, View } from 'react-native';
import { BURST_ART, BurstId, ENEMY_ART, GUARDIAN_ART, SHOT_ART, SKIN, UNIT_ART } from '../art';
import { COLS, EnemyId, LANES, UNITS, UnitId } from '../game/data';
import { Battle } from '../game/engine';
import { CREAM, T } from './kit';
import { hasStrip, Sprite, StripView } from './Sprite';
import { Stage, useStage } from './stage';

export type Fx =
  | { kind: 'burst'; at: number; lane: number; x: number; art: BurstId }
  | { kind: 'bounty'; at: number; lane: number; x: number; text: string }
  | { kind: 'enemy-corpse'; at: number; lane: number; x: number; id: EnemyId }
  | { kind: 'unit-corpse'; at: number; lane: number; x: number; id: UnitId };
export const FX_LIFE: Record<Fx['kind'], number> = { burst: 0.4, bounty: 0.9, 'enemy-corpse': 0.6, 'unit-corpse': 0.5 };

const ENEMY_SCALE: Record<EnemyId, number> = { fly: 0.95, 'stag-beetle': 1.08, 'armored-rhino': 1.22 };

const bodySize = (s: Stage) => Math.min(s.lawn.row * 1.62, s.lawn.cell * 1.32) * s.u;
/** Screen position of a point on the lawn; y is the ground line of the lane. */
const spot = (s: Stage, lane: number, x: number) => ({
  left: (s.lawn.x + x * s.lawn.cell) * s.u,
  ground: (s.lawn.y + (lane + 0.9) * s.lawn.row) * s.u,
});

export const Lawn = memo(function Lawn() {
  const { u, lawn } = useStage();
  return (
    <Image
      source={SKIN.lawn}
      resizeMode="stretch"
      style={{ position: 'absolute', left: lawn.x * u, top: lawn.y * u, width: lawn.w * u, height: lawn.h * u, borderRadius: 6 * u }}
    />
  );
});

/** Touch targets, one per tile. Kept still so a frame never rebuilds them. */
export const Tiles = memo(function Tiles({ placing, taken, onTile }: {
  placing: string | null; taken: string; onTile: (lane: number, col: number) => void;
}) {
  const { u, lawn } = useStage();
  const tiles = [];
  for (let lane = 0; lane < LANES; lane++) for (let col = 0; col < COLS; col++) {
    const full = taken[lane * COLS + col] === '1';
    tiles.push(
      <Pressable
        key={`${lane}-${col}`}
        testID={`tile-${lane}-${col}`}
        accessibilityLabel={`Lane ${lane + 1}, tile ${col + 1}${full ? ', taken' : ''}`}
        onPress={() => onTile(lane, col)}
        style={({ pressed }) => ({
          position: 'absolute', left: (lawn.x + col * lawn.cell) * u, top: (lawn.y + lane * lawn.row) * u,
          width: lawn.cell * u, height: lawn.row * u, padding: 5 * u,
          opacity: pressed ? 1 : 0.85,
        })}
      >
        {placing && !full ? (
          <View pointerEvents="none" style={{ flex: 1, borderRadius: 12 * u, borderWidth: 3 * u, borderColor: '#fff8c4', backgroundColor: '#fff8c433' }} />
        ) : null}
      </Pressable>,
    );
  }
  return <>{tiles}</>;
});

function Shadow({ size }: { size: number }) {
  return <View style={{ position: 'absolute', left: size * 0.17, bottom: size * 0.025, width: size * 0.66, height: size * 0.08, borderRadius: size, backgroundColor: '#0004' }} />;
}

function Health({ ratio, size, color, u }: { ratio: number; size: number; color: string; u: number }) {
  if (ratio >= 1) return null;
  return (
    <View style={{ position: 'absolute', left: size * 0.22, top: size * 0.17, width: size * 0.56, height: 9 * u, backgroundColor: '#1c120c', borderRadius: 3 * u, padding: 2 * u }}>
      <View style={{ width: `${Math.max(0, ratio) * 100}%`, flex: 1, backgroundColor: color, borderRadius: 2 * u }} />
    </View>
  );
}

const pulse = (since: number, length: number) => (since >= 0 && since < length ? Math.sin((since / length) * Math.PI) : 0);

export function Actors({ battle, fx, selected }: { battle: Battle; fx: Fx[]; selected: number | null }) {
  const s = useStage();
  const { u } = s;
  const now = battle.time;
  const size = bodySize(s);
  const layers: { z: number; node: React.ReactNode }[] = [];

  for (const g of battle.guardians) {
    if (g.state === 'spent') continue;
    const charging = g.state === 'charging';
    const p = spot(s, g.lane, charging ? g.x : 0);
    const gs = Math.min(s.lawn.row * 1.5, 164) * u;
    const left = charging ? p.left - gs / 2 : (s.lawn.x + 12) * u - gs;
    const beat = charging ? Math.sin(now * 40) * 4 * u : 0;
    layers.push({
      z: g.lane + (charging ? 0.9 : 0),
      node: (
        <View key={`g${g.lane}`} pointerEvents="none" style={{ position: 'absolute', left, top: p.ground - gs * 0.94, width: gs, height: gs }}>
          {charging ? <Shadow size={gs} /> : null}
          <View style={{ transform: [{ translateY: charging && !hasStrip(GUARDIAN_ART[g.id], 'charge') ? beat : 0 }, { rotate: charging ? '6deg' : '0deg' }, { scale: charging ? 1.2 : 1 }] }}>
            <Sprite art={GUARDIAN_ART[g.id]} pose={charging ? 'charge' : 'idle'} clock={charging ? now - g.startedAt : now} size={gs} />
          </View>
        </View>
      ),
    });
  }

  for (const b of battle.units) {
    const p = spot(s, b.lane, b.x);
    const attack = now - b.attackAt;
    const ranged = !!UNITS[b.id].shot;
    const kick = pulse(attack, 0.24) * (ranged ? -7 : 14) * u * (hasStrip(UNIT_ART[b.id], 'attack') ? 0 : 1);
    const born = Math.min(1, (now - b.bornAt) / 0.18);
    const breathe = hasStrip(UNIT_ART[b.id], 'idle') ? 1 : 1 + Math.sin(now * 3 + b.key) * 0.018;
    const strike = UNIT_ART[b.id].attack;
    const attacking = attack < (strike ? Math.min(strike.frames / strike.fps, UNITS[b.id].every) : 0.3);
    layers.push({
      z: b.lane + 0.2,
      node: (
        <View key={b.key} pointerEvents="none" style={{ position: 'absolute', left: p.left - size / 2, top: p.ground - size * 0.94, width: size, height: size }}>
          {selected === b.key ? (
            <View style={{ position: 'absolute', left: size * 0.02, bottom: -size * 0.02, width: size * 0.96, height: size * 0.2, borderRadius: size, borderWidth: 4 * u, borderColor: '#fff8c4' }} />
          ) : null}
          <Shadow size={size} />
          <View style={{ opacity: now - b.hitAt < 0.09 ? 0.55 : 1, transformOrigin: 'bottom', transform: [{ translateX: kick }, { scaleX: (0.6 + born * 0.4) / breathe }, { scaleY: (0.6 + born * 0.4) * breathe }] }}>
            <Sprite art={UNIT_ART[b.id]} pose={attacking ? 'attack' : 'idle'} clock={attacking ? attack : now + b.key * 0.37} size={size} />
          </View>
          <Health ratio={b.hp / b.maxHp} size={size} color="#5fd04a" u={u} />
        </View>
      ),
    });
  }

  for (const e of battle.enemies) {
    const es = size * ENEMY_SCALE[e.id];
    const p = spot(s, e.lane, e.x);
    const attack = now - e.attackAt;
    const lunge = hasStrip(ENEMY_ART[e.id], 'attack') ? 0 : -pulse(attack, 0.28) * 16 * u;
    const slowed = e.slowUntil > now, sick = e.poisonUntil > now;
    const step = e.biting || hasStrip(ENEMY_ART[e.id], 'walk') ? 0 : Math.abs(Math.sin((now - e.bornAt) * (slowed ? 4 : 8)));
    const biting = e.biting && attack < 0.6;
    layers.push({
      z: e.lane + 0.5,
      node: (
        <View key={e.key} pointerEvents="none" style={{ position: 'absolute', left: p.left - es / 2, top: p.ground - es * 0.94, width: es, height: es }}>
          <Shadow size={es} />
          {slowed || sick ? (
            <View style={{ position: 'absolute', left: es * 0.06, bottom: 0, width: es * 0.88, height: es * 0.2, borderRadius: es, backgroundColor: sick ? '#8cf02caa' : '#cfeaffaa' }} />
          ) : null}
          <View style={{ opacity: now - e.hitAt < 0.07 ? 0.6 : 1, transform: [{ translateX: lunge }, { translateY: -step * 5 * u }, { rotate: `${step * 3}deg` }] }}>
            <Sprite art={ENEMY_ART[e.id]} pose={biting ? 'attack' : 'walk'} clock={biting ? attack : e.biting ? 0 : now - e.bornAt} size={es} />
          </View>
          <Health ratio={e.hp / e.maxHp} size={es} color="#e8382a" u={u} />
        </View>
      ),
    });
  }

  for (const shot of battle.shots) {
    const p = spot(s, shot.lane, shot.x);
    const ss = (shot.id === 'thorn' ? 78 : 64) * u;
    layers.push({
      z: shot.lane + 0.7,
      node: <Image key={shot.key} source={SHOT_ART[shot.id]} fadeDuration={0} style={{ position: 'absolute', left: p.left - ss / 2, top: p.ground - size * 0.42 - ss / 2, width: ss, height: ss }} />,
    });
  }

  fx.forEach((f, i) => {
    const t = Math.min(1, (now - f.at) / FX_LIFE[f.kind]);
    const p = spot(s, f.lane, f.x);
    const key = `${f.kind}${f.at}${i}`;
    let node: React.ReactNode;
    if (f.kind === 'burst') {
      const strip = BURST_ART[f.art];
      const d = Math.round(size * (f.art === 'explosion' ? 1 : 0.6));
      const high = f.art === 'dust' ? 0.12 : 0.42;
      node = (
        <View key={key} pointerEvents="none" style={{ position: 'absolute', left: p.left - d / 2, top: p.ground - size * high - d / 2, opacity: 1 - t * t }}>
          <StripView strip={strip} clock={t * (strip.frames / strip.fps)} size={d} once />
        </View>
      );
    } else if (f.kind === 'bounty') {
      node = <View key={key} pointerEvents="none" style={{ position: 'absolute', left: p.left - 30 * u, top: p.ground - size * 0.8 - t * 40 * u, opacity: 1 - t * t }}><T size={34} color="#d8ff7a" style={{ textShadowColor: '#1d3a08', textShadowRadius: 4 * u, textShadowOffset: { width: 0, height: 2 * u } }}>{f.text}</T></View>;
    } else {
      const enemy = f.kind === 'enemy-corpse';
      const art = f.kind === 'enemy-corpse' ? ENEMY_ART[f.id] : UNIT_ART[f.id];
      const cs = f.kind === 'enemy-corpse' ? size * ENEMY_SCALE[f.id] : size;
      const played = !!art.death;
      node = (
        <View key={key} pointerEvents="none" style={{ position: 'absolute', left: p.left - cs / 2, top: p.ground - cs * 0.94, width: cs, height: cs, opacity: played ? 1 : 1 - t, transform: played ? [] : [{ translateY: t * cs * 0.2 }, { rotate: `${(enemy ? 1 : -1) * t * 80}deg` }, { scale: 1 - t * 0.3 }] }}>
          <Sprite art={art} pose="death" clock={now - f.at} size={cs} once />
        </View>
      );
    }
    layers.push({ z: f.lane + 0.8, node });
  });

  return <>{layers.sort((a, b) => a.z - b.z).map((l) => l.node)}</>;
}

/** A used Guardian leaves an empty stone behind. */
export const Plinths = memo(function Plinths({ spent }: { spent: string }) {
  const { u, lawn } = useStage();
  return (
    <>
      {Array.from({ length: LANES }, (_, lane) => (spent[lane] !== '1' ? null : (
        <View key={lane} pointerEvents="none" style={{ position: 'absolute', left: (lawn.x - 136) * u, top: (lawn.y + lane * lawn.row + lawn.row * 0.62) * u, width: 126 * u, height: lawn.row * 0.36 * u, borderRadius: 60 * u, backgroundColor: '#5c564b', borderWidth: 4 * u, borderColor: '#34302a', borderBottomWidth: 9 * u, alignItems: 'center', justifyContent: 'center' }}>
          <T size={20} color={CREAM}>Used</T>
        </View>
      )))}
    </>
  );
});
