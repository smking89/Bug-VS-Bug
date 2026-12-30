// The browser's version of motion.tsx.
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import type { Strip } from '../art';
import { StripView } from './Sprite';

interface Common { seconds: number; style?: StyleProp<ViewStyle>; children?: ReactNode }

function Loop({ a, b, seconds, there, style, children }: Common & { a: string; b: string; there?: boolean }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    const prop = a.startsWith('o:') ? 'opacity' : 'transform';
    const run = (ref.current as unknown as HTMLElement).animate([{ [prop]: a.replace('o:', '') }, { [prop]: b.replace('o:', '') }], { duration: seconds * 1000, iterations: Infinity, direction: there ? 'alternate' : 'normal', easing: there ? 'ease-in-out' : 'linear' });
    return () => run.cancel();
  }, [a, b, seconds, there]);
  return <View ref={ref} style={style}>{children}</View>;
}

export const Slide = ({ x, y, ...rest }: Common & { x: number; y: number }) => <Loop a="translate(0px, 0px)" b={`translate(${x}px, ${y}px)`} {...rest} />;
export const Sway = ({ from, to, ...rest }: Common & { from: number; to: number }) => <Loop a={`skewX(${from}deg)`} b={`skewX(${to}deg)`} there {...rest} />;
export const Pulse = ({ from, to, ...rest }: Common & { from: number; to: number }) => <Loop a={`o:${from}`} b={`o:${to}`} there {...rest} />;

/** Plays a painted loop, a few times a second: enough for icons. */
export function StripLoop({ strip, size, height, from = 0 }: { strip: Strip; size: number; height?: number; from?: number }) {
  const [n, set] = useState(0);
  useEffect(() => { const id = setInterval(() => set((v) => v + 1), 1000 / 12); return () => clearInterval(id); }, []);
  return <StripView strip={strip} clock={n / 12 + from} size={size} height={height} />;
}
