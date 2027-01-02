// Light in the cracks of a screen's one main button: a faint steady glow and a bright band that crosses
// now and then. Two views move; on low graphics nothing moves.
import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, type ImageSourcePropType, Platform, View } from 'react-native';
import { useQuality } from '../quality';

const NATIVE = Platform.OS !== 'web';
/** The crack light of each painted button, by its plate name. Made by the 3D render beside the button. */
export const BUTTON_GLOW: Record<string, ImageSourcePropType> = {
  'btn-wide-green': require('../../assets/plates-3d/glow-btn-wide-green.webp'),
  'btn-wide-blue': require('../../assets/plates-3d/glow-btn-wide-blue.webp'),
  'btn-wide-red': require('../../assets/plates-3d/glow-btn-wide-red.webp'),
  'btn-ready-green': require('../../assets/plates-3d/glow-btn-ready-green.webp'),
};

/** Fills a button `W` by `H` pixels; put it straight over the button's picture. */
export function ButtonLight({ art, W, H }: { art: ImageSourcePropType; W: number; H: number }) {
  const moving = useQuality() !== 'low', t = useRef(new Animated.Value(0)).current, band = Math.round(W * 0.42);
  useEffect(() => {
    if (!moving) return;
    const loop = Animated.loop(Animated.sequence([Animated.timing(t, { toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: NATIVE }), Animated.delay(1700)]));
    loop.start();
    return () => loop.stop();
  }, [moving, t]);
  const x = t.interpolate({ inputRange: [0, 1], outputRange: [-band, W] }), back = t.interpolate({ inputRange: [0, 1], outputRange: [band, -W] });
  const full = { position: 'absolute', left: 0, top: 0, width: W, height: H } as const;
  return (
    <View pointerEvents="none" style={[full, { overflow: 'hidden' }]}>
      <Image source={art} resizeMode="stretch" fadeDuration={0} style={[full, { opacity: 0.38 }]} />
      {moving ? (
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: band, height: H, overflow: 'hidden', transform: [{ translateX: x }] }}>
          <Animated.View style={[full, { transform: [{ translateX: back }] }]}><Image source={art} resizeMode="stretch" fadeDuration={0} style={full} /></Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}
