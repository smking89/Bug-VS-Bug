// Endless movements that need no work from the game while they run. On a phone the system's own
// animation thread plays them; in a browser motion.web.tsx hands them to the compositor.
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, type StyleProp, View, type ViewStyle } from 'react-native';
import type { Strip } from '../art';

interface Common { seconds: number; style?: StyleProp<ViewStyle>; children?: ReactNode }

function useLoop(seconds: number, there: boolean) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    v.setValue(0);
    const go = (toValue: number) => Animated.timing(v, { toValue, duration: seconds * 1000, easing: there ? Easing.inOut(Easing.sin) : Easing.linear, useNativeDriver: true });
    const run = Animated.loop(there ? Animated.sequence([go(1), go(0)]) : go(1));
    run.start();
    return () => run.stop();
  }, [v, seconds, there]);
  return v;
}

/** Plays a painted loop, stepping from frame to frame, without any work from the game. */
export function StripLoop({ strip, size, height, from = 0 }: { strip: Strip; size: number; height?: number; /** Seconds into the loop it starts. */ from?: number }) {
  const px = Math.round(size), py = Math.round(height ?? size), n = strip.frames, cols = strip.cols ?? n, rows = Math.ceil(n / cols);
  const v = useLoop(n / strip.fps, false);
  const first = Math.floor(from * strip.fps);
  const steps = (at: (frame: number) => number) => {
    const inputRange: number[] = [], outputRange: number[] = [];
    for (let i = 0; i < n; i++) { const o = at((i + first) % n); inputRange.push(i / n, (i + 0.999) / n); outputRange.push(o, o); }
    return v.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  };
  return (
    <View style={{ width: px, height: py, overflow: 'hidden' }}>
      <Animated.Image source={strip.sheet} fadeDuration={0} resizeMode="stretch" resizeMethod="scale" style={{ width: px * cols, height: py * rows, transform: [{ translateX: steps((f) => -(f % cols) * px) }, { translateY: steps((f) => -Math.floor(f / cols) * py) }] }} />
    </View>
  );
}

/** Moves by x, y pixels, then starts over. */
export function Slide({ x, y, seconds, style, children }: Common & { x: number; y: number }) {
  const v = useLoop(seconds, false);
  const to = (n: number) => v.interpolate({ inputRange: [0, 1], outputRange: [0, n] });
  return <Animated.View style={[style, { transform: [{ translateX: to(x) }, { translateY: to(y) }] }]}>{children}</Animated.View>;
}

/** Leans between two angles, in degrees, and back. */
export function Sway({ from, to, seconds, style, children }: Common & { from: number; to: number }) {
  const v = useLoop(seconds, true);
  return <Animated.View style={[style, { transform: [{ skewX: v.interpolate({ inputRange: [0, 1], outputRange: [`${from}deg`, `${to}deg`] }) }] }]}>{children}</Animated.View>;
}

/** Fades between two strengths and back. */
export function Pulse({ from, to, seconds, style, children }: Common & { from: number; to: number }) {
  const v = useLoop(seconds, true);
  return <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) }]}>{children}</Animated.View>;
}
