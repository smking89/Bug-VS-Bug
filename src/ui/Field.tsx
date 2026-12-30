// The lawn and everything that moves on it. Redrawn every frame from the battle state.
import { memo } from 'react';
import { Image, Pressable, View } from 'react-native';
import { artOf, ENEMY_ART, GUARDIAN_ART, isPainted, SHOT_ART, SKIN, SKY, TYPE_ICON } from '../art';
import { BugId, COLS, ENEMIES, ENEMY_WINDUP, EnemyId, formOf, isHybrid, LANES, ShotId, windupOf } from '../game/data';
import { Battle } from '../game/engine';
import type { Weather } from '../game/types';
import { GOLD, STEEL, T } from './kit';
import { Fx, FxView, UNDERFOOT } from './fx';
import { attackClock, hasStrip, muzzleOf, Sprite } from './Sprite';
import { Stage, useStage } from './stage';

export const SHOT_GLOW: Record<ShotId, string> = { spit: '#ff9a2e', web: '#e8eef5', venom: '#7dff2a', thorn: '#a9773f', ice: '#8fdcff', lightning: '#7fc4ff' };
const ENEMY_SCALE: Record<EnemyId, number> = { fly: 0.95, 'crimson-hornet': 0.98, 'black-widow': 1.02, 'shield-termite': 1.05, 'stag-beetle': 1.08, 'armored-rhino': 1.22 };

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
          <View pointerEvents="none" style={{ flex: 1, borderRadius: 4 * u, borderWidth: 3 * u, borderColor: '#f0c763', backgroundColor: '#f0c76322' }} />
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
    <View style={{ position: 'absolute', left: size * 0.22, top: size * 0.25, width: size * 0.56, height: 9 * u, backgroundColor: '#1c120c', borderRadius: 3 * u, padding: 2 * u }}>
      <View style={{ width: `${Math.max(0, ratio) * 100}%`, flex: 1, backgroundColor: color, borderRadius: 2 * u }} />
    </View>
  );
}

const pulse = (since: number, length: number) => (since >= 0 && since < length ? Math.sin((since / length) * Math.PI) : 0);

/** Evolved bugs stand larger. */
/** Painted stages are already drawn bigger. One that borrows the earlier picture is enlarged here. */
const stageScale = (id: BugId, level: number) => (isHybrid(id) ? 1.12 : 1) * (isPainted(id, level) ? 1 : 1 + (level - 1) * 0.11);

export function Actors({ battle, fx, selected }: { battle: Battle; fx: Fx[]; selected: number | null }) {
  const s = useStage();
  const { u } = s;
  const now = battle.time;
  const base = bodySize(s);
  const size = base;
  const chosen = battle.units.find((x) => x.key === selected);
  const partners = new Set(chosen ? battle.partnersOf(chosen).map((x) => x.key) : []);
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
    const art = artOf(b.id, b.level);
    const def = formOf(b.id, b.level);
    const size = Math.round(base * stageScale(b.id, b.level));
    const attack = now - b.attackAt;
    const ranged = !!def.shot;
    const windup = windupOf(def);
    // Lean back, snap forward as the strike lands, then settle.
    const lean = attack < windup ? -Math.sin((attack / windup) * Math.PI * 0.5) : pulse(attack - windup, 0.2);
    const kick = art.attack?.hit ? 0 : attack < 0.6 ? lean * (ranged ? 9 : 22) * u : 0;
    const age = now - b.bornAt;
    const fall = Math.max(0, 1 - age / 0.13);
    const land = pulse(age - 0.13, 0.22);
    const hurt = pulse(now - b.hitAt, 0.14);
    const breathe = hasStrip(art, 'idle') ? 1 : 1 + Math.sin(now * 3 + b.key) * 0.018;
    const strike = art.attack;
    const attacking = attack < (strike ? Math.min(strike.frames / strike.fps, def.every) : 0.3);
    layers.push({
      z: b.lane + 0.2,
      node: (
        <View key={b.key} pointerEvents="none" style={{ position: 'absolute', left: p.left - size / 2, top: p.ground - size * 0.94, width: size, height: size }}>
          {partners.has(b.key) ? (
            <View style={{ position: 'absolute', left: size * 0.08, bottom: -size * 0.02, width: size * 0.84, height: size * 0.22, borderRadius: size, borderWidth: 4 * u, borderColor: '#8dff4a', backgroundColor: '#8dff4a55', transform: [{ scale: 1 + Math.sin(now * 6) * 0.06 }] }} />
          ) : null}
          {selected === b.key ? (
            <View style={{ position: 'absolute', left: size * 0.02, bottom: -size * 0.02, width: size * 0.96, height: size * 0.2, borderRadius: size, borderWidth: 4 * u, borderColor: '#f0c763' }} />
          ) : null}
          <Shadow size={size} />
          <View style={{ transformOrigin: 'bottom', transform: [{ translateX: kick - hurt * 7 * u }, { translateY: -fall * fall * 90 * u }, { scaleX: (1 + land * 0.18 + hurt * 0.05) / breathe }, { scaleY: (1 - land * 0.22 - hurt * 0.05) * breathe }] }}>
            <Sprite art={art} pose={attacking ? 'attack' : 'idle'} clock={attacking ? attackClock(art.attack, attack, windup) : now + b.key * 0.37} size={size} flash={now - b.hitAt < 0.05 || (b.level > 1 && age < 0.12)} />
          </View>
          <Health ratio={b.hp / b.maxHp} size={size} color="#5fd04a" u={u} />
          {b.level > 1 ? (
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 * u }}>
              {Array.from({ length: b.level }, (_, i) => <View key={i} style={{ width: 11 * u, height: 11 * u, backgroundColor: GOLD, borderWidth: 2 * u, borderColor: '#1c0f07', transform: [{ rotate: '45deg' }] }} />)}
            </View>
          ) : null}
        </View>
      ),
    });
  }

  for (const e of battle.enemies) {
    const es = size * ENEMY_SCALE[e.id];
    const p = spot(s, e.lane, e.x);
    const attack = now - e.attackAt;
    const swing = ENEMY_ART[e.id].attack;
    const lunge = swing?.hit ? 0 : -pulse(attack - ENEMY_WINDUP, 0.28) * 20 * u;
    const flinch = pulse(now - e.hitAt, 0.13);
    const slowed = e.slowUntil > now, sick = e.poisonUntil > now;
    const step = e.biting || hasStrip(ENEMY_ART[e.id], 'walk') ? 0 : Math.abs(Math.sin((now - e.bornAt) * (slowed ? 4 : 8)));
    const biting = e.biting && attack < (swing ? swing.frames / swing.fps : 0.6);
    layers.push({
      z: e.lane + 0.5,
      node: (
        <View key={e.key} pointerEvents="none" style={{ position: 'absolute', left: p.left - es / 2, top: p.ground - es * 0.94, width: es, height: es }}>
          <Shadow size={es} />
          {slowed || sick ? (
            <View style={{ position: 'absolute', left: es * 0.06, bottom: 0, width: es * 0.88, height: es * 0.2, borderRadius: es, backgroundColor: sick ? '#8cf02caa' : '#cfeaffaa' }} />
          ) : null}
          <View style={{ transformOrigin: 'bottom', transform: [{ translateX: lunge + flinch * 9 * u }, { translateY: -step * 5 * u }, { rotate: `${step * 3 + flinch * 5}deg` }, { scaleY: 1 - flinch * 0.07 }] }}>
            <Sprite art={ENEMY_ART[e.id]} pose={biting ? 'attack' : 'walk'} clock={biting ? attack : e.biting ? 0 : now - e.bornAt} size={es} flash={now - e.hitAt < 0.05} />
          </View>
          <Health ratio={e.hp / e.maxHp} size={es} color="#e8382a" u={u} />
          <Image source={TYPE_ICON[ENEMIES[e.id].types[0]]} fadeDuration={0} style={{ position: 'absolute', right: es * 0.08, bottom: -es * 0.02, width: 38 * u, height: 38 * u }} />
        </View>
      ),
    });
  }

  for (const shot of battle.shots) {
    const p = spot(s, shot.lane, shot.x);
    const ss = (shot.id === 'thorn' ? 78 : 64) * (1 + (shot.level - 1) * 0.15) * u;
    // Leaves from the stinger or barrel, then settles to the lane's height.
    const settle = Math.max(0, 1 - (now - shot.firedAt) / 0.25);
    const muzzle = muzzleOf(artOf(shot.from, shot.level), base * stageScale(shot.from, shot.level));
    const y = p.ground - size * 0.42 + (muzzle ? size * 0.42 - muzzle.up : 0) * settle;
    const x = p.left + (muzzle ? muzzle.dx - 0.35 * s.lawn.cell * u : 0) * settle;
    const throb = 1 + Math.sin(now * 45 + shot.key) * 0.08;
    layers.push({
      z: shot.lane + 0.7,
      node: (
        <View key={shot.key} pointerEvents="none" style={{ position: 'absolute', left: x, top: y }}>
          {[0.5, 0.28, 0.12].map((o, i) => (
            <View key={i} style={{ position: 'absolute', left: -(i + 1) * 20 * u - 12 * u, top: (-7 + i * 2) * u, width: 26 * u, height: (14 - i * 4) * u, borderRadius: 9 * u, backgroundColor: SHOT_GLOW[shot.id], opacity: o }} />
          ))}
          <Image source={SHOT_ART[shot.id]} fadeDuration={0} style={{ position: 'absolute', left: -ss / 2, top: -ss / 2, width: ss, height: ss, transform: [{ scaleX: 2 - throb }, { scaleY: throb }] }} />
        </View>
      ),
    });
  }

  const at = (lane: number, x: number) => spot(s, lane, x);
  fx.forEach((f, i) => {
    layers.push({
      z: UNDERFOOT.includes(f.kind) ? -1 : f.kind === 'text' || f.kind === 'coin' ? 9 : f.lane + 0.8,
      node: <FxView key={`${f.kind}${f.at}${i}`} f={f} now={now} size={base} u={u} spot={at} enemyScale={ENEMY_SCALE} />,
    });
  });

  return <>{layers.sort((a, b) => a.z - b.z).map((l) => l.node)}</>;
}

/** A used Guardian leaves an empty stone behind. */
export const Plinths = memo(function Plinths({ spent }: { spent: string }) {
  const { u, lawn } = useStage();
  return (
    <>
      {Array.from({ length: LANES }, (_, lane) => (spent[lane] !== '1' ? null : (
        <View key={lane} pointerEvents="none" style={{ position: 'absolute', left: (lawn.x - 136) * u, top: (lawn.y + lane * lawn.row + lawn.row * 0.62) * u, width: 126 * u, height: lawn.row * 0.36 * u, borderRadius: 60 * u, backgroundColor: '#1d1c1a', borderWidth: 4 * u, borderColor: '#6b5424', borderBottomWidth: 9 * u, alignItems: 'center', justifyContent: 'center' }}>
          <T size={20} color={STEEL}>Used</T>
        </View>
      )))}
    </>
  );
});

/** Weather drifting over the lawn: each layer is one repeating picture, moved in a loop. */
export function Sky({ weather, time }: { weather: Weather; time: number }) {
  const { u, lawn } = useStage();
  const tile = Math.round(520 * u);
  const w = lawn.w * u, h = lawn.h * u;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: lawn.x * u, top: lawn.y * u, width: w, height: h, overflow: 'hidden' }}>
      {SKY[weather].map((l, i) => {
        const wrap = (v: number) => (((v % 1) + 1) % 1) * tile - tile;
        const nx = Math.ceil(w / tile) + 1, ny = Math.ceil(h / tile) + 1;
        return (
          <View key={i} style={{ position: 'absolute', left: 0, top: 0, opacity: l.opacity, transform: [{ translateX: wrap(time * l.dx) }, { translateY: wrap(time * l.dy) }] }}>
            {Array.from({ length: nx * ny }, (_, n) => (
              <Image key={n} source={l.sheet} fadeDuration={0} style={{ position: 'absolute', left: (n % nx) * tile, top: Math.floor(n / nx) * tile, width: tile, height: tile }} />
            ))}
          </View>
        );
      })}
    </View>
  );
}
