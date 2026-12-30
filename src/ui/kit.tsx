// Small shared pieces: text, wooden panels, buttons.
import { ReactNode } from 'react';
import { Image, ImageSourcePropType, Pressable, StyleProp, Text, TextStyle, View, ViewStyle } from 'react-native';
import { SKIN, WordId, WORDS } from '../art';
import { useStage } from './stage';

// Taken from the logo: the silver of "Infinite Swarm", the gold of "VS", the black plate.
export const SILVER = '#eceae4';
export const GOLD = '#f0c763';
export const STEEL = '#b9bdb8';

/** The smallest type in design units: about 11.5 points on a phone, where the design's 20 would be 10. */
export const leastSize = (u: number) => Math.min(24, 11.5 / u);
/** The largest type, up to `most`, that keeps a line of capitals within `w`. */
export const fitSize = (text: string, w: number, most: number) => Math.min(most, w / (Math.max(3, text.length) * 0.49));

export function T({ size, color = SILVER, bold = true, style, children, lines, shade, fit }: {
  size: number; color?: string; bold?: boolean; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number; shade?: boolean; /** Already fitted to its frame, so never enlarged. */ fit?: boolean;
}) {
  const { u } = useStage();
  if (!fit) size = Math.max(size, leastSize(u));
  return (
    <Text
      selectable={false}
      allowFontScaling={false}
      numberOfLines={lines}
      style={[{
        fontFamily: bold ? 'SairaCondensed_800ExtraBold' : 'SairaCondensed_600SemiBold',
        fontSize: size * u, lineHeight: size * 1.1 * u, color,
      }, shade ? { textShadowColor: '#000b', textShadowOffset: { width: 0, height: 2 * u }, textShadowRadius: 3 * u } : null, style]}
    >
      {children}
    </Text>
  );
}

/** A word in the logo's painted lettering. Falls back to plain type until it is painted. */
export function Word({ word, text, h, maxW, color = GOLD, rim }: { word: WordId; text: string; h: number; maxW: number; color?: string; rim?: string }) {
  const { u } = useStage();
  const art = WORDS[word];
  if (!art) return <T size={h * 0.8} color={color} shade lines={1}>{text.toUpperCase()}</T>;
  const height = Math.min(h, maxW / art.ratio);
  const box = { height: height * u, width: height * art.ratio * u };
  return (
    <View style={box}>
      {rim ? [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, -2], [-2, 2], [2, 2]].map(([x, y], i) => (
        <Image key={i} source={art.image} resizeMode="contain" fadeDuration={0} tintColor={rim} style={[box, { position: 'absolute', left: x * u, top: y * u }]} />
      )) : null}
      <Image source={art.image} accessibilityLabel={text} resizeMode="contain" fadeDuration={0} style={box} />
    </View>
  );
}

/** Width divided by height of each painted piece. Always size them by this: stretched horns look wrong. */
export const SHAPE = { wide: 2.284, small: 4, ready: 1.84, square: 0.974, info: 2.01, dialog: 1.25, plaque: 2.47, pill: 2.36, card: 1.15, bug: 0.914, shop: 0.64, banner: 1.97 };

/** Painted panel with content on top. */
export function Skin({ art, children, pad }: { art: ImageSourcePropType; children?: ReactNode; pad?: number }) {
  const { u } = useStage();
  return (
    <View style={{ flex: 1, alignSelf: 'stretch' }}>
      <Image source={art} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} />
      <View style={{ flex: 1, padding: (pad ?? 0) * u }}>{children}</View>
    </View>
  );
}

export function Panel({ x, y, w, h, art, style, children }: {
  x: number; y: number; w: number; h: number; art: ImageSourcePropType; style?: StyleProp<ViewStyle>; children?: ReactNode;
}) {
  const { u } = useStage();
  return (
    <View style={{ position: 'absolute', left: x * u, top: y * u, width: w * u, height: h * u }}>
      <Skin art={art}><View style={[{ flex: 1 }, style]}>{children}</View></Skin>
    </View>
  );
}

export function Button({ label, onPress, w, h = w / SHAPE.wide, art = SKIN['btn-wide-green'], disabled, style, children, word, testID }: {
  /** The label in the logo's lettering. */ word?: WordId; label: string; onPress: () => void; w: number; h?: number; art?: ImageSourcePropType;
  disabled?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode; testID?: string;
}) {
  const { u } = useStage();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [{ width: w * u, height: h * u, transform: [{ scale: pressed ? 0.96 : 1 }] }, style]}
    >
      <Skin art={art}>
        {/* The painted face sits below the crest: from 22% to 85% of the height. */}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: h * 0.07 * u }}>
          {children ?? (word ? <Word word={word} text={label} h={h * 0.52} maxW={w * 0.7} /> : <T size={fitSize(label, w * 0.74, Math.min(42, h * 0.42))} lines={1} fit color="#fff" shade>{label.toUpperCase()}</T>)}
        </View>
      </Skin>
    </Pressable>
  );
}

/** The name in the lower half of a bug card, on two lines when it has two words. */
export function CardWords({ name, w, h, color }: { name: string; w: number; h: number; color?: string }) {
  const { u } = useStage(), words = name.toUpperCase().split(' ');
  let lines = [words.join(' ')];
  // Broken where the longer line comes out shortest.
  for (let i = 1; i < words.length; i++) { const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')]; if (lines.length < 2 || Math.max(...two.map((x) => x.length)) < Math.max(...lines.map((x) => x.length))) lines = two; }
  const size = fitSize(lines.reduce((a, b) => (b.length > a.length ? b : a)), w * 0.88, h * 0.17);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: h * 0.56 * u, height: h * 0.37 * u, alignItems: 'center', justifyContent: 'center' }}>
      {lines.map((l) => <T key={l} size={size} fit lines={1} shade color={color}>{l}</T>)}
    </View>
  );
}

/** A card's name, large enough to read on a phone, over the small one painted on the card. `w` is the card's width in pixels. */
export function CardName({ name, w }: { name: string; w: number }) {
  const { u } = useStage(), wide = w / u, h = Math.max(38, wide * 0.18);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -w * 0.02, right: -w * 0.02, top: (w / 0.706) * 0.885 - (h / 2) * u, height: h * u }}>
      <Skin art={SKIN['text-field']}><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: h * 0.1 * u }}><T size={fitSize(name, wide * 0.88, Math.min(34, h * 0.66))} fit lines={1} shade>{name.toUpperCase()}</T></View></Skin>
    </View>
  );
}

/** How tall a screen's header is: the way out on the left, tabs in the middle. Upright the tabs get a row of their own. */
export const headOf = ({ up }: { up?: boolean }) => (up ? 184 : 100);
export function Head({ left, title, tabs, right }: { left?: ReactNode; title?: ReactNode; tabs?: ReactNode; right?: ReactNode }) {
  const { u, up } = useStage();
  const row = { flexDirection: 'row', alignItems: 'center' } as const;
  if (!up) return (
    <View style={[row, { height: 100 * u, justifyContent: 'space-between', paddingHorizontal: 12 * u }]}>
      <View style={{ minWidth: 200 * u }}>{left}</View>
      <View style={row}>{title}{tabs}</View>
      <View style={{ minWidth: 200 * u, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
  return (
    <View style={{ height: 184 * u }}>
      <View style={[row, { height: 98 * u, justifyContent: 'space-between', paddingHorizontal: 8 * u }]}>{left ?? <View style={{ width: 200 * u }} />}{title}{right}</View>
      <View style={[row, { height: 84 * u, justifyContent: 'center' }]}>{tabs}</View>
    </View>
  );
}
