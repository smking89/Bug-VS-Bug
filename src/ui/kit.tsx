// Small shared pieces: text, wooden panels, buttons.
import { ReactNode } from 'react';
import { Image, ImageSourcePropType, Pressable, StyleProp, Text, TextStyle, View, ViewStyle } from 'react-native';
import { SKIN } from '../art';
import { useStage } from './stage';

export const INK = '#2b1a10';
export const CREAM = '#f7e9c4';
export const BRONZE = '#b0813f';
export const PARCHMENT = '#d9bd8b';

export function T({ size, color = CREAM, bold = true, style, children, lines, shade }: {
  size: number; color?: string; bold?: boolean; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number; shade?: boolean;
}) {
  const { u } = useStage();
  return (
    <Text
      selectable={false}
      allowFontScaling={false}
      numberOfLines={lines}
      style={[{
        fontFamily: bold ? 'BarlowCondensed_800ExtraBold' : 'BarlowCondensed_600SemiBold',
        fontSize: size * u, lineHeight: size * 1.1 * u, color,
      }, shade ? { textShadowColor: '#000b', textShadowOffset: { width: 0, height: 2 * u }, textShadowRadius: 3 * u } : null, style]}
    >
      {children}
    </Text>
  );
}

/** The mockup's framed plate: dark edge, bronze ring, colored face with a lit top half. */
export function Plate({ color, ring = BRONZE, radius = 12, children }: {
  color: string; ring?: string; radius?: number; children?: ReactNode;
}) {
  const { u } = useStage();
  return (
    <View style={{ flex: 1, alignSelf: 'stretch', backgroundColor: '#1c0f07', borderRadius: radius * u, padding: 3 * u }}>
      <View style={{ flex: 1, backgroundColor: ring, borderRadius: (radius - 2) * u, padding: 5 * u, borderBottomWidth: 3 * u, borderBottomColor: '#0006', borderTopWidth: 2 * u, borderTopColor: '#fff5' }}>
        <View style={{ flex: 1, backgroundColor: color, borderRadius: (radius - 5) * u, overflow: 'hidden', borderWidth: 2 * u, borderColor: '#0007' }}>
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '48%', backgroundColor: '#ffffff12' }} />
          {children}
        </View>
      </View>
    </View>
  );
}

/** Painted panel, stretched to fit, with content on top. */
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

export function Button({ label, onPress, w, h = 84, size = 40, art = SKIN['btn-green'], disabled, style, children }: {
  label: string; onPress: () => void; w: number; h?: number; size?: number; art?: ImageSourcePropType;
  disabled?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode;
}) {
  const { u } = useStage();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [{ width: w * u, height: h * u, transform: [{ scale: pressed ? 0.96 : 1 }] }, style]}
    >
      <Skin art={art}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {children ?? <T size={size} color="#fff6dc" shade>{label.toUpperCase()}</T>}
        </View>
      </Skin>
    </Pressable>
  );
}
