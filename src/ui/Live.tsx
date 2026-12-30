// Menu pieces that move: mode buttons and banners built from layers, and icons with their own loop.
import type { Power } from '../game/data';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, View } from 'react-native';
import { ICON_LIVE, LIVE, type LiveLayer } from '../art';
import { StripView } from './Sprite';
import { useStage } from './stage';

let still = false;
AccessibilityInfo.isReduceMotionEnabled().then((v) => { still = v; }).catch(() => {});

/** Seconds since mounting, a few times a second: enough for painted loops. */
function useLoop(fps: number) {
  const [n, set] = useState(0);
  useEffect(() => {
    if (still) return;
    const id = setInterval(() => set((v) => v + 1), 1000 / fps);
    return () => clearInterval(id);
  }, [fps]);
  return n / fps;
}

export function Live({ name, w }: { name: keyof typeof LIVE; w: number }) {
  const { u } = useStage();
  const t = useLoop(12);
  const { size, layers } = LIVE[name];
  const k = (w * u) / size[0];
  return (
    <View style={{ width: size[0] * k, height: size[1] * k }}>
      {(layers as LiveLayer[]).map(({ image, strip, r, flip }, i) => (
        <View key={i} style={{ position: 'absolute', left: r[0] * k, top: r[1] * k, transform: flip ? [{ scaleX: -1 }] : [] }}>
          {strip ? <StripView strip={strip} clock={t + i * 0.7} size={r[2] * k} height={r[3] * k} /> : <Image source={image} resizeMode="stretch" fadeDuration={0} style={{ width: r[2] * k, height: r[3] * k }} />}
        </View>
      ))}
    </View>
  );
}

/** Drawn at the size its still icon would have. */
export function LiveIcon({ id, size }: { id: keyof typeof ICON_LIVE; size: number }) {
  const { u } = useStage();
  const t = useLoop(12);
  const strip = ICON_LIVE[id] as LiveLayer['strip'] & object;
  const d = size / (strip.scale ?? 1);
  return <View style={{ width: size * u, height: size * u }}><View style={{ position: 'absolute', left: ((size - d) / 2) * u, top: ((size - d) / 2) * u }}><StripView strip={strip} clock={t} size={d * u} /></View></View>;
}
/** The moving icon of a power-up. */
export const iconOf = (p: Power) => (p.id === 'nuke' ? 'nuke-1' : `${p.id}-${p.tier}`) as keyof typeof ICON_LIVE;
