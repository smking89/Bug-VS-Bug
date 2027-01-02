// The logo: its two creatures breathe, and every few seconds they lunge at each other and the painted sparks burst.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Image, View } from 'react-native';
import { LOGO_LIVE, type Strip, UI_ART } from '../art';
import { StripView } from './Sprite';

const FPS = 24;
const { size: FULL, layers, lunge, every, sparksAt, burst, glintAt } = LOGO_LIVE;
const sheets = [burst.sheet, ...layers.map((l) => l.strip?.sheet ?? l.image!), ...Object.values(lunge).map((s) => s.sheet)];
const lasts = (s: Strip) => s.frames / s.fps;
/** Seconds the light of the clash falls on the letters. */
const FLARE = 0.35;

export function LiveLogo({ size, first = 1.6 }: { size: number; /** Seconds until the first lunge. */ first?: number }) {
  // The still logo stands in until every piece has arrived.
  const arrived = useRef(new Set<number>());
  const [ready, setReady] = useState(false);
  const [calm, setCalm] = useState(false);
  const [n, tick] = useState(0);
  /** When the lunge in progress, or the next one, begins. */
  const clash = useRef(first);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setCalm).catch(() => {}); }, []);
  useEffect(() => {
    if (!ready || calm) return;
    const id = setInterval(() => tick((v) => v + 1), 1000 / FPS);
    return () => clearInterval(id);
  }, [ready, calm]);
  const t = n / FPS;
  if (t - clash.current > 2.6) clash.current = t + every[0] + Math.random() * (every[1] - every[0]) - 2.6;
  const k = size / FULL, since = t - clash.current;
  const here = (i: number) => { arrived.current.add(i); if (arrived.current.size === sheets.length) setReady(true); };
  const at = (r: number[]) => ({ position: 'absolute', left: r[0] * k, top: r[1] * k }) as const;
  return (
    <View accessibilityLabel="Rumble Kingdom" style={{ width: size, height: size }}>
      {!ready || calm ? <Image source={UI_ART.logo} resizeMode="contain" fadeDuration={0} style={{ width: size, height: size }} /> : layers.map(({ name, image, strip, r }) => {
        if (image) return <Image key={name} source={image} resizeMode="stretch" fadeDuration={0} style={[at(r), { width: r[2] * k, height: r[3] * k }]} />;
        let s = strip!, clock = t;
        if (name === 'glint') {
          clock = since - glintAt;
          if (clock < 0 || clock >= lasts(s)) return null;
        } else if (name === 'sparks') {
          clock = since - sparksAt;
          if (clock >= 0 && clock < lasts(burst)) s = burst;
          else clock = clock < 0 ? t : clock - lasts(burst);
        } else if (lunge[name]) {
          if (since >= 0 && since < lasts(lunge[name])) { s = lunge[name]; clock = since; }
          else if (since >= 0) clock = since - lasts(lunge[name]);
        }
        return <View key={name} style={at(r)}><StripView strip={s} clock={clock} size={r[2] * k} height={r[3] * k} /></View>;
      })}
      {ready && !calm && since > sparksAt && since < sparksAt + FLARE ? (
        <Image source={layers[0].image!} resizeMode="stretch" fadeDuration={0} tintColor="#ffd98a" style={[at(layers[0].r), { width: layers[0].r[2] * k, height: layers[0].r[3] * k, opacity: 0.3 * (1 - (since - sparksAt) / FLARE) * (0.6 + 0.4 * Math.sin(since * 90)) }]} />
      ) : null}
      {ready || calm ? null : <View style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0.01 }}>{sheets.map((s, i) => <Image key={i} source={s as number} fadeDuration={0} resizeMethod="scale" onLoad={() => here(i)} style={{ width: 4, height: 4 }} />)}</View>}
    </View>
  );
}
