// The ground: grass that sways in the wind and changes color with who holds each lane.
import { memo, ReactNode } from 'react';
import { Image, View } from 'react-native';
import { BLADES, BOARD_ART, GUST, LAWN } from '../art';
import { COLS, LANES } from '../game/data';
import type { Ground } from '../game/engine';
import type { BoardId } from '../game/shop';
import type { Weather } from '../game/types';
import { Slide, Sway } from './motion';
import { useQuality } from '../quality';
import { useStage } from './stage';
import { FADE, WIND } from './wind';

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

/** Part of a lane, cut from the painted lawn that belongs to one side. */
function Held({ lane, from, to, sheet, opacity }: { lane: number; from: number; to: number; sheet: number; opacity: number }) {
  const { u, lawn } = useStage();
  const a = Math.max(0, from) * lawn.cell * u, b = Math.min(COLS, to) * lawn.cell * u;
  if (b <= a) return null;
  return (
    <View style={{ position: 'absolute', left: a, top: 0, width: b - a, height: lawn.row * u, overflow: 'hidden', opacity }}>
      <Image source={sheet} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: -a, top: -lane * lawn.row * u, width: lawn.cell * COLS * u, height: lawn.row * LANES * u }} />
    </View>
  );
}

const LaneGround = memo(function LaneGround({ lane, front, heat, blue, red }: { lane: number; front: number; heat: number; blue: number; red: number }) {
  const { u, lawn } = useStage();
  return (
    <View style={{ position: 'absolute', left: 0, top: lane * lawn.row * u, width: lawn.cell * COLS * u, height: lawn.row * u }}>
      {heat > 0.02 ? slices(front, 1).map(([a, b, k], i) => <Held key={`b${i}`} lane={lane} sheet={blue} from={a} to={b} opacity={k * heat} />) : null}
      {heat > 0.02 ? slices(front, -1).map(([a, b, k], i) => <Held key={`r${i}`} lane={lane} sheet={red} from={a} to={b} opacity={k * heat} />) : null}
    </View>
  );
});

/** One row of blades across a lane, in the color of whoever holds the ground under it. */
const Row = memo(function Row({ y, h, dim, shift, front, heat, lean, seconds, free }: { /** The blades of ground nobody holds, if any grow there. */ free: number | null; y: number; h: number; dim: number; shift: number; front: number; heat: number; lean: number; seconds: number }) {
  const { u, lawn } = useStage();
  const w = lawn.w * u, tile = h * 8;
  const strip = (side: keyof typeof BLADES, from: number, to: number, opacity: number): ReactNode => {
    const a = Math.max(0, from) * lawn.cell * u, b = Math.min(COLS, to) * lawn.cell * u;
    if (b <= a || opacity < 0.02) return null;
    return (
      <View key={side} style={{ position: 'absolute', left: a, top: 0, width: b - a, height: h, overflow: 'hidden', opacity }}>
        {Array.from({ length: Math.ceil(w / tile) + 1 }, (_, i) => i).filter((i) => (i + 1 - shift) * tile > a && (i - shift) * tile < b).map((i) => (
          <Image key={i} source={side === 'green' ? free! : BLADES[side]} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: i * tile - shift * tile - a, top: 0, width: tile + 1, height: h }} />
        ))}
      </View>
    );
  };
  const blades = <>{free ? strip('green', 0, COLS, heat > 0.98 ? 0 : 1) : null}{strip('blue', 0, front, heat)}{strip('red', front, COLS, heat)}</>;
  if (!lean) return <View style={{ position: 'absolute', left: 0, top: y, width: w, height: h, opacity: dim }}>{blades}</View>;
  return (
    <Sway from={lean * 0.45} to={-lean} seconds={seconds} style={{ position: 'absolute', left: 0, top: y, width: w, height: h, opacity: dim, transformOrigin: 'bottom' }}>
      {blades}
    </Sway>
  );
});

/** The lawn's own space, lanes running right. Upright it is turned so that they run up the screen. */
export function Along({ children }: { children: ReactNode }) {
  const { u, up, lawn } = useStage(), long = lawn.cell * COLS * u;
  return <View style={{ position: 'absolute', left: 0, top: up ? long : 0, width: long, height: lawn.row * LANES * u, transformOrigin: 'top left', transform: up ? [{ rotate: '-90deg' }] : [] }}>{children}</View>;
}

export const Lawn = memo(function Lawn({ ground, weather, board }: { ground: string; weather: Weather; board: BoardId | null }) {
  const { u, up, lawn } = useStage(), drawn = useQuality();
  const [lean, seconds] = WIND[weather];
  const lanes = ground.split('|').map((g) => g.split(',').map(Number));
  const { free, blue, red, blades } = board ? BOARD_ART[board] : { free: LAWN.green, blue: LAWN.blue, red: LAWN.red, blades: BLADES.green };
  const row = lawn.row * u, h = row * 0.34;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: lawn.x * u, top: lawn.y * u, width: lawn.w * u, height: lawn.h * u, borderRadius: 6 * u, overflow: 'hidden' }}>
      <Along>
        <Image source={free} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', width: lawn.cell * COLS * u, height: lawn.row * LANES * u }} />
        {lanes.map(([front, heat], lane) => <LaneGround key={lane} lane={lane} front={front} heat={heat} blue={blue} red={red} />)}
      </Along>
      {/* Upright only phones without a canvas come here, and those do without the blades. */}
      {up ? null : Array.from({ length: LANES * 2 }, (_, i) => {
        const lane = i >> 1;
        if (drawn !== 'high' && !(i % 2)) return null;
        return <Row key={i} free={blades} y={row * (lane + (i % 2 ? 0.95 : 0.52)) - h} h={h} dim={i % 2 ? 1 : 0.7} shift={((i * 37) % 100) / 100} front={lanes[lane][0]} heat={lanes[lane][1]} lean={drawn === 'low' ? 0 : lean} seconds={seconds * 0.5 * (1 + ((i * 2 + lane) % 3) * 0.23)} />;
      })}
      {drawn === 'high' ? <View style={{ position: 'absolute', top: 0, left: lawn.w * -0.5 * u, width: lawn.w * 0.4 * u, height: lawn.h * u, opacity: 0.3, transform: [{ skewX: '-18deg' }] }}>
        <Slide x={lawn.w * 2.1 * u} y={0} seconds={seconds * 2.2}><Image source={GUST} resizeMode="stretch" style={{ width: lawn.w * 0.4 * u, height: lawn.h * u }} /></Slide>
      </View> : null}
    </View>
  );
});

/** The ground as text, so the lawn is only redrawn when a border has visibly moved. */
export const groundKey = (ground: Ground[]) => ground.map((g) => `${Math.round(g.front * 8) / 8},${Math.round(g.heat * 12) / 12}`).join('|');
