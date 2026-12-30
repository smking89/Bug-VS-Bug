import { Fragment, memo } from 'react';
import { Image, View } from 'react-native';
import { Art, artOf, LATER, Pose, Strip, STRIPS, stripsOf } from '../art';

import type { BugId } from '../game/data';
export const hasStrip = (art: Art, pose: Pose) => !!art[pose];

export function StripView({ strip, clock, size, once, tint }: { strip: Strip; clock: number; size: number; once?: boolean; tint?: string }) {
  const px = Math.round(size); // whole pixels, so a neighboring frame never bleeds in
  const cols = strip.cols ?? strip.frames;
  const rows = Math.ceil(strip.frames / cols);
  const n = Math.max(0, Math.floor(clock * strip.fps));
  const frame = once ? Math.min(strip.frames - 1, n) : n % strip.frames;
  return (
    <View style={{ width: px, height: px, overflow: 'hidden' }}>
      <Image
        source={strip.sheet} fadeDuration={0} resizeMode="stretch" resizeMethod="scale"
        style={{
          width: px * cols, height: px * rows, tintColor: tint,
          transform: [{ translateX: -(frame % cols) * px }, { translateY: -Math.floor(frame / cols) * px }],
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
export function Sprite({ art, pose, clock, size, once, flash }: { art: Art; pose: Pose; clock: number; size: number; once?: boolean; flash?: boolean }) {
  const strip = art[pose];
  const still = pose === 'charge' && art.running ? art.running : art.still;
  const draw = (tint?: string) => strip
    ? <StripView strip={strip} clock={clock} size={size} once={once} tint={tint} />
    : <Image source={still} style={{ width: size, height: size, tintColor: tint }} resizeMode="contain" fadeDuration={0} />;
  if (!flash) return draw();
  return <View>{draw()}<View style={{ position: 'absolute', left: 0, top: 0, opacity: 0.75 }}>{draw('#fff')}</View></View>;
}

/** When the clip should start so its hit frame meets a strike landing `windup` seconds in. */
export const attackClock = (strip: Strip | undefined, since: number, windup: number) => {
  if (!strip?.hit) return since;
  const hitAt = strip.hit / strip.fps;
  return since < windup ? (since / windup) * hitAt : hitAt + since - windup;
};

/** Keeps every strip decoded, so a bug never blinks when it changes pose. */
export const Prewarm = memo(function Prewarm() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0.01 }}>
      {LATER.map((s, i) => <Image key={`s${i}`} source={s} fadeDuration={0} style={{ position: 'absolute', width: 1, height: 1 }} />)}
      {STRIPS.map(tiny)}
    </View>
  );
});

const tiny = (s: Strip, i: number) => (
  <Image key={i} source={s.sheet} resizeMethod="scale" fadeDuration={0} style={{ position: 'absolute', width: s.cols ?? s.frames, height: Math.ceil(s.frames / (s.cols ?? s.frames)) }} />
);

/** Loads the forms the bugs on the lawn are, or could merge into. `forms` looks like "spitter:2,scorpwasp:1". */
export const Warm = memo(function Warm({ forms }: { forms: string }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0.01 }}>
      {forms.split(',').filter(Boolean).map((f) => {
        const [id, level] = f.split(':');
        return <Fragment key={f}>{stripsOf(artOf(id as BugId, Number(level))).map(tiny)}</Fragment>;
      })}
    </View>
  );
});
