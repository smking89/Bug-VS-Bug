// The hornless plate: cracked stone with a chiseled gold edge, in three colors. One picture cut in nine,
// so it can be any size without its corners stretching. Whatever is put inside sits in its middle.
import type { ReactNode } from 'react';
import { Image, type ImageSourcePropType, type StyleProp, View, type ViewStyle } from 'react-native';

export type FrameColor = 'black' | 'crimson' | 'emerald';
// Rows top to bottom, each left to right.
const TILES: Record<FrameColor, ImageSourcePropType[]> = {
  black: [
    require('../../../assets/kingdoms/frame-black-00.webp'), require('../../../assets/kingdoms/frame-black-01.webp'), require('../../../assets/kingdoms/frame-black-02.webp'),
    require('../../../assets/kingdoms/frame-black-10.webp'), require('../../../assets/kingdoms/frame-black-11.webp'), require('../../../assets/kingdoms/frame-black-12.webp'),
    require('../../../assets/kingdoms/frame-black-20.webp'), require('../../../assets/kingdoms/frame-black-21.webp'), require('../../../assets/kingdoms/frame-black-22.webp'),
  ],
  crimson: [
    require('../../../assets/kingdoms/frame-crimson-00.webp'), require('../../../assets/kingdoms/frame-crimson-01.webp'), require('../../../assets/kingdoms/frame-crimson-02.webp'),
    require('../../../assets/kingdoms/frame-crimson-10.webp'), require('../../../assets/kingdoms/frame-crimson-11.webp'), require('../../../assets/kingdoms/frame-crimson-12.webp'),
    require('../../../assets/kingdoms/frame-crimson-20.webp'), require('../../../assets/kingdoms/frame-crimson-21.webp'), require('../../../assets/kingdoms/frame-crimson-22.webp'),
  ],
  emerald: [
    require('../../../assets/kingdoms/frame-emerald-00.webp'), require('../../../assets/kingdoms/frame-emerald-01.webp'), require('../../../assets/kingdoms/frame-emerald-02.webp'),
    require('../../../assets/kingdoms/frame-emerald-10.webp'), require('../../../assets/kingdoms/frame-emerald-11.webp'), require('../../../assets/kingdoms/frame-emerald-12.webp'),
    require('../../../assets/kingdoms/frame-emerald-20.webp'), require('../../../assets/kingdoms/frame-emerald-21.webp'), require('../../../assets/kingdoms/frame-emerald-22.webp'),
  ],
};

/** `w`, `h` and the corner `c` are in real pixels. The corner is never more than half the height. */
export function Frame({ color = 'black', w, h, c, style, children }: { color?: FrameColor; w: number; h: number; c: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const corner = Math.round(Math.min(c, h / 2, w / 2)), xs = [0, corner, w - corner], ys = [0, corner, h - corner];
  // The pieces overlap by a hair, so no seam shows between them.
  const ws = [corner, w - corner * 2 + 1, corner], hs = [corner, h - corner * 2 + 1, corner];
  return (
    <View style={[{ width: w, height: h }, style]}>
      {TILES[color].map((tile, i) => {
        const col = i % 3, row = (i - col) / 3;
        if (ws[col] <= 0 || hs[row] <= 0) return null;
        return <Image key={i} source={tile} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: xs[col] - (col === 1 ? 0.5 : 0), top: ys[row] - (row === 1 ? 0.5 : 0), width: ws[col], height: hs[row] }} />;
      })}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
    </View>
  );
}
