// The dung beetle rolls out the lawn, and lays the grass along the loading bar.
import { memo, useEffect, useRef, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { DIRT, LOADING_BAR as BAR, PUSHER, SOD } from '../art';
import { playSfx } from '../audio/sfx';
import { COLS, LANES } from '../game/data';
import { Along } from './Lawn';
import { StripView } from './Sprite';
import { useStage } from './stage';

const LANE_S = 1.9, GAP_S = 0.45, FADE_S = 0.35;
/** The roll turns by itself in its sheet, so it can shrink while it moves. */
function Roller({ x, bottom, d, beetle, clock, opacity = 1 }: { x: number; bottom: number; d: number; beetle: number; clock: number; opacity?: number }) {
  return (
    <>
      <View style={{ position: 'absolute', left: x - d / 2 - beetle * 0.6, top: bottom - beetle * 0.94, opacity }}><StripView strip={PUSHER} clock={clock} size={beetle} /></View>
      <View style={{ position: 'absolute', left: x - d / 2, top: bottom - d * 0.96, opacity }}><StripView strip={SOD} clock={clock * 1.4} size={d} /></View>
    </>
  );
}

function Bare({ lane, from }: { lane: number; from: number }) {
  const { u, lawn } = useStage();
  const long = lawn.cell * COLS * u, a = from * long, w = long - a;
  return w < 1 ? null : (
    <View style={{ position: 'absolute', left: a, top: lane * lawn.row * u, width: w, height: lawn.row * u + 1, overflow: 'hidden' }}>
      <Image source={DIRT} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: -a, top: -lane * lawn.row * u, width: long, height: lawn.row * LANES * u }} />
    </View>
  );
}

/** Lanes that have no lawn in this battle. */
export const BareLanes = memo(function BareLanes({ open }: { open: number }) {
  const { u, lawn } = useStage();
  if (open >= LANES) return null;
  return (
    <View style={{ position: 'absolute', left: lawn.x * u, top: lawn.y * u, width: lawn.w * u, height: lawn.h * u }}>
      <Along>{Array.from({ length: LANES }, (_, l) => l).filter((l) => rank(l) > (open - 1) / 2).map((l) => <Bare key={l} lane={l} from={0} />)}</Along>
    </View>
  );
});
const rank = (lane: number) => Math.abs(lane - (LANES - 1) / 2);

/** Grass rolls out over bare ground, the middle lane first. A tap skips it. */
export function RollOut({ open, onDone }: { open: number; onDone: () => void }) {
  const { u, up, lawn } = useStage();
  const [t, setT] = useState(0);
  const heard = useRef(-1);
  const ranks = up ? (LANES - 1) / 2 : (open - 1) / 2;
  const end = LANE_S + ranks * GAP_S + FADE_S;
  useEffect(() => {
    let raf = 0, last = 0, clock = 0;
    const tick = (ms: number) => {
      clock += last ? Math.min(0.05, (ms - last) / 1000) : 0;
      last = ms;
      const lanes = Math.min(ranks, Math.floor((clock - 0.35) / GAP_S));
      if (lanes > heard.current) { heard.current = lanes; playSfx('sod_roll'); }
      if (clock >= end) { onDone(); return; }
      setT(clock);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [end, ranks, onDone]);
  // Upright the beetles still push from left to right, so they lay strips across the lanes in play.
  const row = up ? (lawn.h * u) / LANES : lawn.row * u, left = up ? ((LANES - open) / 2) * lawn.row * u : 0, long = up ? open * lawn.row * u : lawn.w * u;
  const lanes = Array.from({ length: LANES }, (_, l) => l).filter((l) => rank(l) <= ranks).map((l) => {
    const p = Math.min(1, Math.max(0, (t - rank(l) * GAP_S) / LANE_S));
    const since = t - rank(l) * GAP_S;
    return { l, p: p * p * (3 - 2 * p) * 0.35 + p * 0.65, show: Math.min(1, Math.max(0, since / 0.2 + 1)), fade: Math.min(1, Math.max(0, (since - LANE_S) / FADE_S)) };
  });
  return (
    <Pressable accessibilityLabel="Skip" onPress={onDone} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: lawn.x * u, top: lawn.y * u, width: lawn.w * u, height: lawn.h * u }}>
        {lanes.map(({ l, p }) => up ? p < 1 ? (
          <View key={`d${l}`} style={{ position: 'absolute', left: left + p * long, top: l * row, width: (1 - p) * long, height: row + 1, overflow: 'hidden' }}>
            <Image source={DIRT} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: -left - p * long, top: -l * row, width: lawn.w * u, height: lawn.h * u }} />
          </View>
        ) : null : <Bare key={`d${l}`} lane={l} from={p} />)}
        {lanes.map(({ l, p, show, fade }) => fade < 1 ? (
          <Roller key={l} x={left + p * long} bottom={(l + 0.97) * row} d={Math.min(row, 100 * u) * (1.3 - 0.62 * p)} beetle={Math.min(row, 100 * u) * 1.6} clock={t} opacity={show * (1 - fade)} />
        ) : null)}
      </View>
    </Pressable>
  );
}

/** The bar on the loading screen. `done` goes from 0 to 1. */
export function GrassBar({ done, w }: { done: number; w: number }) {
  const { u } = useStage();
  const target = useRef(done);
  target.current = done;
  const [at, setAt] = useState({ p: 0, t: 0 });
  useEffect(() => {
    // The roll follows the real progress smoothly instead of jumping with each picture.
    let raf = 0, last = 0;
    const tick = (ms: number) => {
      const dt = last ? Math.min(0.05, (ms - last) / 1000) : 0;
      last = ms;
      setAt(({ p, t }) => ({ p: Math.min(target.current, p + dt * Math.max(0.25, (target.current - p) * 3)), t: t + dt }));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const k = (w * u) / BAR.size[0];
  const x = BAR.x0 + (BAR.x1 - BAR.x0) * at.p;
  const full = { position: 'absolute', left: 0, top: 0, width: BAR.size[0] * k, height: BAR.size[1] * k } as const;
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(done * 100) }} style={{ width: BAR.size[0] * k, height: BAR.size[1] * k }}>
      <Image source={BAR.frame} fadeDuration={0} resizeMode="stretch" style={full} />
      <View style={{ position: 'absolute', left: 0, top: 0, width: x * k, height: BAR.size[1] * k, overflow: 'hidden' }}><Image source={BAR.grass} fadeDuration={0} resizeMode="stretch" style={full} /></View>
      <Roller x={x * k} bottom={BAR.rollBottom * k} d={(BAR.rollStart + (BAR.rollEnd - BAR.rollStart) * at.p) * k} beetle={BAR.beetle * k} clock={at.t} />
    </View>
  );
}
