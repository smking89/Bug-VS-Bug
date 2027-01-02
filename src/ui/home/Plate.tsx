// The shared stone plate and the three kinds of button made from it. See ../plates.ts for the rules.
import { type ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, Image, Platform, Pressable, type StyleProp, View, type ViewStyle } from 'react-native';
import { T } from '../kit';
import { CREAM, EDGE, type EdgeKind, faceOf, GOLD_WORD, PLATE_ART, type PlateColor, SIZE, wordSize } from '../plates';
import { useStage } from '../stage';
import { useQuality } from '../../quality';
import { GLOW_GOLD, GOLD_LINE, PLATE } from './art';

/** One part of the plate's picture, stretched to fill its place. Corners keep their shape; sides and middle stretch. */
function Part({ art, x, y, w, h, sx, sy, sw, sh }: { art: number; x: number; y: number; w: number; h: number; sx: number; sy: number; sw: number; sh: number }) {
  if (w <= 0 || h <= 0) return null;
  const kx = w / sw, ky = h / sh;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width: w, height: h, overflow: 'hidden' }}>
      <Image source={art} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: -sx * kx, top: -sy * ky, width: PLATE_ART.w * kx, height: PLATE_ART.h * ky }} />
    </View>
  );
}

/** A plate's picture cut in nine, in whole pixels. Each part laps a pixel over its neighbour, so no seam shows. */
function Nine({ art, W, H, b }: { art: number; W: number; H: number; b: number }) {
  const c = PLATE_ART.corner, lap = 1;
  const xs = [0, b - lap, W - b], ws = [b, W - 2 * b + 2 * lap, b], sxs = [0, c, PLATE_ART.w - c], sws = [c, PLATE_ART.w - 2 * c, c];
  const ys = [0, b - lap, H - b], hs = [b, H - 2 * b + 2 * lap, b], sys = [0, c, PLATE_ART.h - c], shs = [c, PLATE_ART.h - 2 * c, c];
  return <>{[1, 0, 2].flatMap((j) => [1, 0, 2].map((i) => <Part key={`${i}${j}`} art={art} x={xs[i]} y={ys[j]} w={ws[i]} h={hs[j]} sx={sxs[i]} sy={sys[j]} sw={sws[i]} sh={shs[j]} />))}</>;
}

const NATIVE = Platform.OS !== 'web';
/** One clock for every light on the screen: 0 to 1 while the light crosses, then a rest. */
export function useSweep(on: boolean, cross = 1500, rest = 1700) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) return;
    const loop = Animated.loop(Animated.sequence([Animated.timing(t, { toValue: 1, duration: cross, easing: Easing.linear, useNativeDriver: NATIVE }), Animated.delay(rest)]));
    loop.start();
    return () => loop.stop();
  }, [on, cross, rest, t]);
  return t;
}

/** Light in a plate's cracks: a faint steady glow, and a bright band that crosses now and then. Only two
 *  views move, and on low graphics nothing moves at all. */
function CrackLight({ art, W, H, b }: { art: number; W: number; H: number; b: number }) {
  const moving = useQuality() !== 'low', t = useSweep(moving), band = Math.round(W * 0.42);
  const x = t.interpolate({ inputRange: [0, 1], outputRange: [-band, W] }), back = t.interpolate({ inputRange: [0, 1], outputRange: [band, -W] });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, opacity: 0.38 }}><Nine art={art} W={W} H={H} b={b} /></View>
      {moving ? (
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: band, height: H, overflow: 'hidden', transform: [{ translateX: x }] }}>
          <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: [{ translateX: back }] }}><Nine art={art} W={W} H={H} b={b} /></Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** A stone plate of any size, with everything inside it centered on its face both ways. */
export function Plate({ w, h, color = 'black', edge = 'normal', art, glow, children, style, row = true }: {
  /** Size in design units. */ w: number; h: number; color?: PlateColor; edge?: EdgeKind; /** Another picture cut the same way, such as the edge alone. */ art?: number;
  /** The light in this plate's cracks, a picture cut the same way. */ glow?: number;
  children?: ReactNode; style?: StyleProp<ViewStyle>; /** Children side by side (the default) or stacked. */ row?: boolean;
}) {
  const { u } = useStage();
  const src = art ?? PLATE[color], W = Math.round(w * u), H = Math.round(h * u);
  const b = Math.round(Math.min(EDGE[edge] * u, H / 2, W / 2));
  const f = faceOf(w, h, edge);
  return (
    <View style={[{ width: W, height: H }, style]}>
      <Nine art={src} W={W} H={H} b={b} />
      {glow ? <CrackLight art={glow} W={W} H={H} b={b} /> : null}
      <View {...({ dataSet: { face: '1' } } as object)} style={{ position: 'absolute', left: f.x * u, top: f.y * u, width: f.w * u, height: f.h * u, flexDirection: row ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>{children}</View>
    </View>
  );
}

/** A word on a plate: one line, centered, shrunk when it is long. */
export function PlateWord({ text, w, h, most = SIZE.button, edge, color = CREAM, taken }: { text: string; w: number; h: number; most?: number; edge?: EdgeKind; color?: string; /** Width already used beside the word, such as an icon. */ taken?: number }) {
  return <View {...({ dataSet: taken ? { word: '1' } : { label: 'stone' } } as object)}><T size={wordSize(text, w, h, most, edge, taken)} fit lines={1} color={color} shade>{text}</T></View>;
}

/** Normal button: coloured stone, thin gold edge, no horns. */
export function PlainButton({ label, onPress, w, h = 92, color = 'emerald', testID, style, most }: { label: string; onPress: () => void; w: number; h?: number; color?: PlateColor; testID?: string; style?: StyleProp<ViewStyle>; most?: number }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.96 : 1 }] }, style]}>
      <Plate w={w} h={h} color={color}><PlateWord text={label} w={w} h={h} most={most} /></Plate>
    </Pressable>
  );
}

/** Main button: the gold plate with a glow. One on a screen. */
export function MainButton({ label, onPress, w, h, children, disabled, testID, style }: { label: string; onPress: () => void; w: number; h: number; children?: ReactNode; disabled?: boolean; testID?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.96 : 1 }], opacity: disabled ? 0.45 : 1}, style]}>
      <Plate w={w} h={h} color="gold" edge="main" glow={GLOW_GOLD}>{children ?? <PlateWord text={label} w={w} h={h} most={SIZE.title} edge="main" color="#3a1c00" />}</Plate>
    </Pressable>
  );
}

/** Quiet tab: a word with no frame. The chosen one is gold with a painted gold line under it. */
export function QuietTab({ label, chosen, onPress, w, testID }: { label: string; chosen: boolean; onPress: () => void; w: number; testID?: string }) {
  const { u } = useStage();
  return (
    <Pressable testID={testID} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: chosen }} onPress={onPress} style={{ width: w * u, height: 84 * u, alignItems: 'center' }}>
      <View style={{ height: 64 * u, justifyContent: 'center' }}><T size={Math.min(SIZE.button, (w - 12) / Math.max(1.5, label.length * 0.5))} fit lines={1} color={chosen ? GOLD_WORD : CREAM} shade>{label}</T></View>
      {chosen ? <Image source={GOLD_LINE} resizeMode="stretch" fadeDuration={0} style={{ width: (w - 40) * u, height: 9 * u }} /> : null}
    </Pressable>
  );
}

/** A counter: its icon and its number together inside one plate, both centered, nothing sticking out. */
export function Counter({ icon, text, label, w = 208, h = 72 }: { icon: number; text: string; label: string; w?: number; h?: number }) {
  const { u } = useStage(), size = 44;
  return (
    <View accessibilityLabel={label}>
      <Plate w={w} h={h} edge="thin">
        <Image source={icon} resizeMode="contain" fadeDuration={0} style={{ width: size * u, height: size * u, marginRight: 10 * u }} />
        <PlateWord text={text} w={w} h={h} edge="thin" color={GOLD_WORD} taken={size + 10} />
      </Plate>
    </View>
  );
}
