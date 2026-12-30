import { Fragment, memo } from 'react';
import { Image, Platform, View } from 'react-native';
import { Art, formArt, GUARDIAN_ART, LATER, ON_CANVAS, Pose, Strip, STRIPS, stripsOf } from '../art';

import { drawn } from './drawn';
import type { GuardianId } from '../game/data';
/** How far down its frame a bug's feet are. */
export const GROUND = 0.94;
/** Sheets that have finished loading. Until then the bug shows its still picture instead of a gap. */
export const loaded = new Set<Strip['sheet']>();

/** Where shots leave a bug drawn at this size: sideways from its middle, and up from the ground. */
export function muzzleOf(art: Art, size: number) {
  const s = art.attack;
  if (!s?.muzzle) return null;
  const d = size / (s.scale ?? 1);
  return { dx: (s.muzzle[0] - 0.5) * d, up: (GROUND - s.muzzle[1]) * d };
}

export const hasStrip = (art: Art, pose: Pose) => !!art[pose];

/** Which frame of a strip shows after this many seconds. */
export const frameOf = (strip: Strip, clock: number, once?: boolean) => {
  const n = Math.max(0, Math.floor(clock * strip.fps));
  return once ? Math.min(strip.frames - 1, n) : n % strip.frames;
};

export function StripView({ strip, clock, size, height, once, tint }: { strip: Strip; clock: number; size: number; /** For frames that aren't square. */ height?: number; once?: boolean; tint?: string }) {
  const py = Math.round(height ?? size);
  const px = Math.round(size); // whole pixels, so a neighboring frame never bleeds in
  const cols = strip.cols ?? strip.frames;
  const rows = Math.ceil(strip.frames / cols);
  const frame = frameOf(strip, clock, once);
  return (
    <View style={{ width: px, height: py, overflow: 'hidden' }}>
      <Image
        source={strip.sheet} fadeDuration={0} resizeMode="stretch" resizeMethod="scale"
        style={{
          width: px * cols, height: py * rows, tintColor: tint,
          transform: [{ translateX: -(frame % cols) * px }, { translateY: -Math.floor(frame / cols) * py }],
        }}
      />
    </View>
  );
}

/**
 * Draws one bug. If the art has a strip for this pose it plays the strip; otherwise it
 * shows the still image and the caller supplies the motion. `clock` is seconds since the pose
 * began. `flash` lights the whole bug white for the instant it is hit.
 */
export function Sprite({ art, pose, clock, size, once, flash, glow, glowSize = 1.06, wash }: {
  art: Art; pose: Pose; clock: number; size: number; once?: boolean; flash?: boolean;
  /** Color of a light around the bug's outline. */
  glow?: string; glowSize?: number;
  /** Color laid over a bug that is poisoned or slowed. */
  wash?: string;
}) {
  const strip = art[pose];
  const still = pose === 'charge' && art.running ? art.running : art.still;
  // Frames with extra room around the bug are drawn larger, with the feet kept on the ground line.
  const d = Math.round(size / (strip?.scale ?? 1));
  const draw = (tint?: string) => strip && loaded.has(strip.sheet)
    ? <View style={{ width: size, height: size }}><View style={{ position: 'absolute', left: (size - d) / 2, top: (size - d) * GROUND }}><StripView strip={strip} clock={clock} size={d} once={once} tint={tint} /></View></View>
    : <Image source={still} style={{ width: size, height: size, tintColor: tint }} resizeMode="contain" fadeDuration={0} />;
  const over = flash ? '#fff' : wash;
  if (!over && !glow) return draw();
  return (
    <View>
      {glow ? <View style={{ position: 'absolute', left: 0, top: 0, opacity: 0.9, transform: [{ scale: glowSize }] }}>{draw(glow)}</View> : null}
      {draw()}
      {over ? <View style={{ position: 'absolute', left: 0, top: 0, opacity: flash ? 0.75 : 0.22 }}>{draw(over)}</View> : null}
    </View>
  );
}

/** When the clip should start so its hit frame meets a strike landing `windup` seconds in. */
export const attackClock = (strip: Strip | undefined, since: number, windup: number) => {
  if (!strip?.hit) return since;
  const hitAt = strip.hit / strip.fps;
  return since < windup ? (since / windup) * hitAt : hitAt + since - windup;
};

/** Keeps every strip decoded, so a bug never blinks when it changes pose. */
export const Prewarm = memo(function Prewarm() {
  const web = Platform.OS === 'web', canvas = !web && drawn.onCanvas();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0.01 }}>
      {LATER.filter((s) => web || !canvas || !ON_CANVAS.has(s)).map((s, i) => <Image key={`s${i}`} source={s} fadeDuration={0} style={{ position: 'absolute', width: 1, height: 1 }} />)}
      {web || canvas ? null : STRIPS.map(tiny)}
    </View>
  );
});

const tiny = (s: Strip, i: number) => (
  <Image key={i} source={s.sheet} onLoad={() => loaded.add(s.sheet)} resizeMethod="scale" fadeDuration={0} style={{ position: 'absolute', width: s.cols ?? s.frames, height: Math.ceil(s.frames / (s.cols ?? s.frames)) }} />
);

/** Loads the movement of every bug on the lawn or about to be. `forms` looks like "spitter:2,scorpwasp:1,fly". */
export const Warm = memo(function Warm({ forms, guard = [] }: { forms: string; guard?: GuardianId[] }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0.01 }}>
      {guard.map((id) => <Fragment key={id}>{stripsOf(GUARDIAN_ART[id]).map(tiny)}</Fragment>)}
      {forms.split(',').filter(Boolean).map((f) => {
        return <Fragment key={f}>{stripsOf(formArt(f)).map(tiny)}</Fragment>;
      })}
    </View>
  );
});
