// The ground: grass that sways in the wind and changes color with who holds each lane.
import { memo, ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Image, Platform, View } from 'react-native';
import { BLADES, GUST, LAWN } from '../art';
import { COLS, LANES } from '../game/data';
import type { Ground } from '../game/engine';
import type { Weather } from '../game/types';
import { useStage } from './stage';

const native = Platform.OS !== 'web';
/** How hard the wind blows: lean in degrees, and seconds per sway. */
const WIND: Record<Weather, [number, number]> = {
  clear: [9, 2.6], fog: [5, 3.6], heatwave: [6, 3.4], rain: [13, 1.7], 'toxic-rain': [13, 1.8], thunderstorm: [20, 1.1], sandstorm: [24, 0.9], blizzard: [20, 1.1],
};
const FADE = 1.2; // the border between two colors fades over this many tiles
const STEPS = 6;
/** Slices of a lane as [from, to, strength]: one large one, then thin ones that fade out toward the border. */
const slices = (front: number, side: 1 | -1): [number, number, number][] => {
  const solid = front - (side * FADE) / 2;
  const out: [number, number, number][] = [side > 0 ? [0, solid, 1] : [solid, COLS, 1]];
  for (let i = 0; i < STEPS; i++) {
    const a = solid + (side * i * FADE) / STEPS, b = solid + (side * (i + 1) * FADE) / STEPS;
    out.push([Math.min(a, b), Math.max(a, b), 1 - (i + 0.5) / STEPS]);
  }
  return out;
};
// Keeps each moving piece on its own layer in a browser, so moving it doesn't repaint the lawn.
const LAYER = (native ? null : { willChange: 'transform' }) as object | null;
const SHEETS = { blue: LAWN.blue, red: LAWN.red };

/** Part of a lane, cut from the painted lawn that belongs to one side. */
function Held({ lane, from, to, side, opacity }: { lane: number; from: number; to: number; side: 'blue' | 'red'; opacity: number }) {
  const { u, lawn } = useStage();
  const a = Math.max(0, from) * lawn.cell * u, b = Math.min(COLS, to) * lawn.cell * u;
  if (b <= a) return null;
  return (
    <View style={{ position: 'absolute', left: a, top: 0, width: b - a, height: lawn.row * u, overflow: 'hidden', opacity }}>
      <Image source={SHEETS[side]} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: -a, top: -lane * lawn.row * u, width: lawn.w * u, height: lawn.h * u }} />
    </View>
  );
}

const LaneGround = memo(function LaneGround({ lane, front, heat }: { lane: number; front: number; heat: number }) {
  const { u, lawn } = useStage();
  return (
    <View style={{ position: 'absolute', left: 0, top: lane * lawn.row * u, width: lawn.w * u, height: lawn.row * u }}>
      {heat > 0.02 ? slices(front, 1).map(([a, b, k], i) => <Held key={`b${i}`} lane={lane} side="blue" from={a} to={b} opacity={k * heat} />) : null}
      {heat > 0.02 ? slices(front, -1).map(([a, b, k], i) => <Held key={`r${i}`} lane={lane} side="red" from={a} to={b} opacity={k * heat} />) : null}
    </View>
  );
});

/** One row of blades across a lane, in the color of whoever holds the ground under it. */
const Row = memo(function Row({ y, h, dim, shift, front, heat, lean }: { y: number; h: number; dim: number; shift: number; front: number; heat: number; lean: Animated.AnimatedInterpolation<string> }) {
  const { u, lawn } = useStage();
  const w = lawn.w * u, tile = h * 8;
  const strip = (side: keyof typeof BLADES, from: number, to: number, opacity: number): ReactNode => {
    const a = Math.max(0, from) * lawn.cell * u, b = Math.min(COLS, to) * lawn.cell * u;
    if (b <= a || opacity < 0.02) return null;
    return (
      <View key={side} style={{ position: 'absolute', left: a, top: 0, width: b - a, height: h, overflow: 'hidden', opacity }}>
        {Array.from({ length: Math.ceil(w / tile) + 1 }, (_, i) => i).filter((i) => (i + 1 - shift) * tile > a && (i - shift) * tile < b).map((i) => (
          <Image key={i} source={BLADES[side]} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: i * tile - shift * tile - a, top: 0, width: tile + 1, height: h }} />
        ))}
      </View>
    );
  };
  return (
    <Animated.View style={{ position: 'absolute', left: 0, top: y, width: w, height: h, opacity: dim, transformOrigin: 'bottom', transform: [{ skewX: lean }], ...LAYER }}>
      {strip('green', 0, COLS, heat > 0.98 ? 0 : 1)}
      {strip('blue', 0, front, heat)}
      {strip('red', front, COLS, heat)}
    </Animated.View>
  );
});

export const Lawn = memo(function Lawn({ ground, weather }: { ground: string; weather: Weather }) {
  const { u, lawn } = useStage();
  const [sways] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));
  const [gust] = useState(() => new Animated.Value(0));
  const [lean, seconds] = WIND[weather];
  useEffect(() => {
    // Three rhythms shared between the rows, so neighbors never move together.
    const runs = sways.map((v, i) => {
      const half = (toValue: number) => Animated.timing(v, { toValue, duration: seconds * 500 * (1 + i * 0.23), easing: Easing.inOut(Easing.sin), useNativeDriver: native });
      return Animated.loop(Animated.sequence([half(1), half(0)]));
    });
    runs.push(Animated.loop(Animated.timing(gust, { toValue: 1, duration: seconds * 2200, easing: Easing.linear, useNativeDriver: native })));
    runs.forEach((r) => r.start());
    return () => runs.forEach((r) => r.stop());
  }, [sways, gust, seconds]);
  const lanes = ground.split('|').map((g) => g.split(',').map(Number));
  const row = lawn.row * u, h = row * 0.34;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: lawn.x * u, top: lawn.y * u, width: lawn.w * u, height: lawn.h * u, borderRadius: 6 * u, overflow: 'hidden' }}>
      <Image source={LAWN.green} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', width: lawn.w * u, height: lawn.h * u }} />
      {lanes.map(([front, heat], lane) => <LaneGround key={lane} lane={lane} front={front} heat={heat} />)}
      {Array.from({ length: LANES * 2 }, (_, i) => {
        const lane = i >> 1;
        const swing = sways[(i * 2 + lane) % 3].interpolate({ inputRange: [0, 1], outputRange: [`${lean * 0.45}deg`, `${-lean}deg`] });
        return <Row key={i} y={row * (lane + (i % 2 ? 0.95 : 0.52)) - h} h={h} dim={i % 2 ? 1 : 0.7} shift={((i * 37) % 100) / 100} front={lanes[lane][0]} heat={lanes[lane][1]} lean={swing} />;
      })}
      <Animated.View style={{ position: 'absolute', top: 0, left: 0, width: lawn.w * 0.4 * u, height: lawn.h * u, opacity: 0.3, ...LAYER, transform: [{ translateX: gust.interpolate({ inputRange: [0, 1], outputRange: [lawn.w * -0.5 * u, lawn.w * 1.6 * u] }) }, { skewX: '-18deg' }] }}>
        <Image source={GUST} resizeMode="stretch" style={{ width: '100%', height: '100%' }} />
      </Animated.View>
    </View>
  );
});

/** The ground as text, so the lawn is only redrawn when a border has visibly moved. */
export const groundKey = (ground: Ground[]) => ground.map((g) => `${Math.round(g.front * 8) / 8},${Math.round(g.heat * 12) / 12}`).join('|');
