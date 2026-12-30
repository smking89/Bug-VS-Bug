// Menu pieces that move: mode buttons and banners built from layers, and icons with their own loop.
import { isSolo, type Power } from '../game/data';
import { AccessibilityInfo, Image, View } from 'react-native';
import { ICON_LIVE, LIVE, type LiveLayer } from '../art';
import { StripLoop } from './motion';
import { StripView } from './Sprite';
import { useStage } from './stage';

let still = false;
AccessibilityInfo.isReduceMotionEnabled().then((v) => { still = v; }).catch(() => {});

const Loop = ({ strip, size, height, from }: { strip: LiveLayer['strip'] & object; size: number; height?: number; from?: number }) => (still ? <StripView strip={strip} clock={from ?? 0} size={size} height={height} /> : <StripLoop strip={strip} size={size} height={height} from={from} />);

export function Live({ name, w }: { name: keyof typeof LIVE; w: number }) {
  const { u } = useStage();
  const { size, layers } = LIVE[name];
  const k = (w * u) / size[0];
  return (
    <View style={{ width: size[0] * k, height: size[1] * k }}>
      {(layers as LiveLayer[]).map(({ image, strip, r, flip }, i) => (
        <View key={i} style={{ position: 'absolute', left: r[0] * k, top: r[1] * k, transform: flip ? [{ scaleX: -1 }] : [] }}>
          {strip ? <Loop strip={strip} from={i * 0.7} size={r[2] * k} height={r[3] * k} /> : <Image source={image} resizeMode="stretch" fadeDuration={0} style={{ width: r[2] * k, height: r[3] * k }} />}
        </View>
      ))}
    </View>
  );
}

/** Drawn at the size its still icon would have. */
export function LiveIcon({ id, size }: { id: keyof typeof ICON_LIVE; size: number }) {
  const { u } = useStage();
  const strip = ICON_LIVE[id] as LiveLayer['strip'] & object;
  const d = size / (strip.scale ?? 1);
  return <View style={{ width: size * u, height: size * u }}><View style={{ position: 'absolute', left: ((size - d) / 2) * u, top: ((size - d) / 2) * u }}><Loop strip={strip} size={d * u} /></View></View>;
}
/** The moving icon of a power-up. */
export const iconOf = (p: Power) => (isSolo(p.id) ? 'nuke-1' : `${p.id}-${p.tier}`) as keyof typeof ICON_LIVE;
