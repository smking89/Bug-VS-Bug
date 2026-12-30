import { memo } from 'react';
import { Image, View } from 'react-native';
import { Art, Pose, Strip, STRIPS } from '../art';

export const hasStrip = (art: Art, pose: Pose) => !!art[pose];

export function StripView({ strip, clock, size, once }: { strip: Strip; clock: number; size: number; once?: boolean }) {
  const px = Math.round(size); // whole pixels, so a neighboring frame never bleeds in
  const n = Math.max(0, Math.floor(clock * strip.fps));
  const frame = once ? Math.min(strip.frames - 1, n) : n % strip.frames;
  return (
    <View style={{ width: px, height: px, overflow: 'hidden' }}>
      <Image
        source={strip.sheet} fadeDuration={0} resizeMode="stretch" resizeMethod="scale"
        style={{ width: px * strip.frames, height: px, transform: [{ translateX: -frame * px }] }}
      />
    </View>
  );
}

/**
 * Draws one bug. If the art has a strip for this pose it plays the strip; otherwise it
 * shows the still image and the caller supplies the motion. `clock` is seconds since the pose began.
 */
export function Sprite({ art, pose, clock, size, once }: { art: Art; pose: Pose; clock: number; size: number; once?: boolean }) {
  const strip = art[pose];
  if (strip) return <StripView strip={strip} clock={clock} size={size} once={once} />;
  const still = pose === 'charge' && art.running ? art.running : art.still;
  return <Image source={still} style={{ width: size, height: size }} resizeMode="contain" fadeDuration={0} />;
}

/** Keeps every strip decoded, so a bug never blinks when it changes pose. */
export const Prewarm = memo(function Prewarm() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0.01 }}>
      {STRIPS.map((s, i) => <Image key={i} source={s.sheet} resizeMethod="scale" fadeDuration={0} style={{ position: 'absolute', width: s.frames, height: 1 }} />)}
    </View>
  );
});
