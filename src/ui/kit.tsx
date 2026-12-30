// Small shared pieces: text, wooden panels, buttons.
import { ReactNode } from 'react';
import { Image, ImageSourcePropType, Pressable, StyleProp, Text, TextStyle, View, ViewStyle } from 'react-native';
import { SKIN, WordId, WORDS } from '../art';
import { useStage } from './stage';

// Taken from the logo: the silver of "Infinite Swarm", the gold of "VS", the black plate.
export const SILVER = '#eceae4';
export const GOLD = '#f0c763';
export const STEEL = '#b9bdb8';

export function T({ size, color = SILVER, bold = true, style, children, lines, shade }: {
  size: number; color?: string; bold?: boolean; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number; shade?: boolean;
}) {
  const { u } = useStage();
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
export const SHAPE = { wide: 3.02, small: 4, ready: 1.84, square: 0.974, info: 2.01, dialog: 1.45, plaque: 2.47, pill: 2.36, card: 1.15, shop: 0.64, banner: 1.97 };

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

export function Button({ label, onPress, w, h = w / SHAPE.wide, size = 32, art = SKIN['btn-wide-green'], disabled, style, children, word, testID }: {
  /** The label in the logo's lettering. */ word?: WordId; label: string; onPress: () => void; w: number; h?: number; size?: number; art?: ImageSourcePropType;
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
        {/* The painted face sits below the crest: from 30% to 81% of the height. */}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: h * 0.11 * u }}>
          {children ?? (word ? <Word word={word} text={label} h={Math.min(h * 0.44, size * 1.5)} maxW={w * 0.62} /> : <T size={size} color="#fff" shade>{label.toUpperCase()}</T>)}
        </View>
      </Skin>
    </Pressable>
  );
}

/** How tall a screen's header is: the way out on the left, tabs in the middle. Upright the tabs get a row of their own. */
export const headOf = ({ up }: { up?: boolean }) => (up ? 172 : 96);
export function Head({ left, title, tabs, right }: { left?: ReactNode; title?: ReactNode; tabs?: ReactNode; right?: ReactNode }) {
  const { u, up } = useStage();
  const row = { flexDirection: 'row', alignItems: 'center' } as const;
  if (!up) return (
    <View style={[row, { height: 96 * u, justifyContent: 'space-between', paddingHorizontal: 12 * u }]}>
      <View style={{ minWidth: 200 * u }}>{left}</View>
      <View style={row}>{title}{tabs}</View>
      <View style={{ minWidth: 200 * u, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
  return (
    <View style={{ height: 172 * u }}>
      <View style={[row, { height: 92 * u, justifyContent: 'space-between', paddingHorizontal: 8 * u }]}>{left ?? <View style={{ width: 200 * u }} />}{title}{right}</View>
      <View style={[row, { height: 76 * u, justifyContent: 'center' }]}>{tabs}</View>
    </View>
  );
}
