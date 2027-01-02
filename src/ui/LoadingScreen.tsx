// The Clash: Jadehorn and Emberfang stalk toward each other on the dark stump arena while green and red
// energy fill the bar from both ends, exactly as far as the pictures have really loaded. When the two
// meet, the creatures strike and the logo slams in. The strike takes half a second.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import { artOf, BURST_ART, LATER, LOADING_BAR, SKIN, type Strip } from '../art';
import { playSfx } from '../audio/sfx';
import { T } from './kit';
import { LiveLogo } from './LiveLogo';
import { GROUND, StripView } from './Sprite';
import { useStage } from './stage';

const TIPS = [
  'Two of the same creature merge into a stronger form.', 'Some pairs of different creatures make a hybrid.', 'Weather helps some types and hurts others.',
  'Fireflies in the back pay for everything in front.', 'An Apex charges once. Make it count.', 'You can swap your team in the middle of a battle.',
  'Jadehorn clamps an enemy between its horns and throws it back.', 'Emberfang bites faster once its health drops below half.',
];
const AT_MOST_MS = 15000;
/** Seconds: the strike lands, the logo starts to fall, the logo lands, the game begins. */
const HIT = 0.21, DROP = 0.25, LAND = 0.5, LEAVE = 0.95;

const JADE = artOf('jadehorn', 1), EMBER = artOf('emberfang', 1);
const WALK: Record<'jade' | 'ember', Strip> = {
  jade: { sheet: require('../../assets/loading/jadehorn_walk.webp'), frames: 16, fps: 20, cols: 6 },
  ember: { sheet: require('../../assets/loading/emberfang_walk.webp'), frames: 16, fps: 20, cols: 6, scale: 0.933 },
};
const ARENA = require('../../assets/loading/arena.jpg');
const GREEN = { image: require('../../assets/loading/energy-green.jpg'), ratio: 1364 / 96 }, RED = { image: require('../../assets/loading/energy-red.jpg'), ratio: 1188 / 96 };
/** The bar's frame with the track cut open, drawn over the energy. */
const BAR_OPEN = require('../../assets/loading/bar-open.webp');
const WORD_LOADING = { image: require('../../assets/loading/word-loading.webp'), ratio: 724 / 200 }, WORD_TIP = { image: require('../../assets/loading/word-tip.webp'), ratio: 263 / 175 };
/** The track inside the bar, in the pixels of its painting. */
const TRACK = { x0: 152, x1: 1022, y0: 76, y1: 156, mid: 116 };
const HIT_JADE = BURST_ART['impact-jadehorn'], HIT_EMBER = BURST_ART['impact-emberfang'], DUST = BURST_ART.dust;
/** Moving pictures the creatures need. Until they arrive, the still paintings stand in. */
const MOVING = [WALK.jade, WALK.ember, JADE.idle, EMBER.idle, JADE.attack, EMBER.attack].filter((s): s is Strip => !!s);

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const abs = { position: 'absolute' } as const;

/** One creature in its frame, feet on the ground line. */
function Beast({ strip, still, clock, size, once, flip }: { strip?: Strip; still: number; clock: number; size: number; once?: boolean; flip?: boolean }) {
  const d = Math.round(size / (strip?.scale ?? 1));
  return (
    <View style={{ width: size, height: size, transform: flip ? [{ scaleX: -1 }] : [] }}>
      {strip
        ? <View style={[abs, { left: (size - d) / 2, top: (size - d) * GROUND }]}><StripView strip={strip} clock={clock} size={d} once={once} /></View>
        : <Image source={still} resizeMode="contain" fadeDuration={0} style={{ width: size, height: size }} />}
    </View>
  );
}

/** A strip of energy that flows along the track and shows only as far as the bar is full. */
function Energy({ art, left, width, top, h, from, flow }: { art: typeof GREEN; left: number; width: number; top: number; h: number; /** Where the pattern starts, in the bar. */ from: number; flow: number }) {
  const tw = h * 1.5 * art.ratio, x = from - tw + (((flow % tw) + tw) % tw) - left;
  if (width < 1) return null;
  return (
    <View style={[abs, { left, top, width, height: h, overflow: 'hidden' }]}>
      {[0, 1].map((i) => <Image key={i} source={art.image} resizeMode="stretch" fadeDuration={0} style={[abs, { left: x + i * tw, top: -h * 0.25, width: tw + 1, height: h * 1.5 }]} />)}
    </View>
  );
}

export function LoadingScreen({ onDone }: { onDone: () => void }) {
  const { u, w, h } = useStage();
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)]);
  /** How much has really loaded. */
  const real = useRef(0);
  const arrived = useRef(new Set<number>());
  const [moving, setMoving] = useState(false);
  const [now, setNow] = useState({ p: 0, t: 0, walk: 0, still: 0, clash: -1 });
  const said = useRef({ hit: false, land: false, done: false });

  useEffect(() => {
    let live = true, loaded = 0, late = false;
    const queue = [...new Set(LATER)];
    const total = queue.length;
    if (!total) real.current = 1;
    const worker = async () => {
      for (let next = queue.pop(); next !== undefined && live; next = queue.pop()) {
        // A picture that fails here is tried again when it is drawn.
        await Asset.loadAsync(next).catch(() => {});
        loaded += 1;
        if (!late) real.current = loaded / total;
      }
    };
    void Promise.all(Array.from({ length: 6 }, worker));
    const limit = setTimeout(() => { late = true; real.current = 1; }, AT_MOST_MS); // on a very slow line, play while the rest arrives
    return () => { live = false; clearTimeout(limit); };
  }, []);

  useEffect(() => {
    let raf = 0, last = 0;
    const tick = (ms: number) => {
      const dt = (last ? Math.min(0.05, (ms - last) / 1000) : 0);
      last = ms;
      setNow((s) => {
        // The bar follows the real progress closely, but never jumps.
        let p = Math.min(real.current, s.p + Math.max((real.current - s.p) * dt * 9, dt * 0.25));
        if (real.current - p < 0.002) p = real.current;
        const moved = p - s.p, still = moved > 0.0005 ? 0 : s.still + dt;
        const clash = s.clash >= 0 ? s.clash + dt : p >= 1 ? 0 : -1;
        // Legs move only as far as the bar did, and a moment longer so a step is finished.
        return { p, t: s.t + dt, still, clash, walk: s.walk + moved * 10 + (still < 0.12 && clash < 0 ? dt * 6 : 0) };
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const { p, t, clash } = now;
  useEffect(() => {
    const s = said.current;
    if (clash >= HIT && !s.hit) { s.hit = true; playSfx('hit_steel_stag'); playSfx('enemy_bite_2'); }
    if (clash >= LAND && !s.land) { s.land = true; playSfx('boulder_crush'); }
    if (clash >= LEAVE && !s.done) { s.done = true; onDone(); }
  }, [clash, onDone]);

  const W = w * u, H = h * u, up = H > W;
  const L = up
    ? { logo: W * 0.98, ly: H * 0.315, barW: W * 0.97, by: H * 0.605, cs: W * 0.43, plateW: W * 0.9, py: H * 0.85, word: W * 0.3, wy: H * 0.683, font: 46 }
    : { logo: H * 0.6, ly: H * 0.305, barW: Math.min(W * 0.52, H * 1.15), by: H * 0.61, cs: H * 0.34, plateW: H * 0.6, py: H * 0.86, word: H * 0.19, wy: H * 0.705, font: 28 };
  const k = L.barW / LOADING_BAR.size[0], barH = LOADING_BAR.size[1] * k, bx = (W - L.barW) / 2, by = L.by - barH / 2;
  const th = (TRACK.y1 - TRACK.y0) * k, half = ((TRACK.x1 - TRACK.x0) / 2) * k, tx0 = TRACK.x0 * k, tx1 = TRACK.x1 * k;

  // Each strike and the landing shake the screen.
  const shake = Math.max(0, clash >= HIT ? 1 - (clash - HIT) / 0.3 : 0, clash >= LAND ? 0.8 * (1 - (clash - LAND) / 0.28) : 0) * W * 0.012;
  const jolt = (n: number) => Math.sin(t * 173 + n * 2.1) * Math.cos(t * 97 + n) * shake;

  const cs = Math.round(L.cs), feet = by + barH * 0.36;
  const start = 0.5 - (0.34 * L.barW) / W, end = 0.5 - (0.27 * cs) / W;
  const xj = W * (start + (end - start) * p) + clamp(clash / 0.2) * cs * 0.16, xe = W - xj;
  const fade = clash < 0.3 ? 1 : clamp(1 - (clash - 0.3) / 0.14);
  const pose = clash >= 0 ? 'attack' : now.still > 0.35 ? 'idle' : 'walk';
  const beast = (who: 'jade' | 'ember') => {
    const art = who === 'jade' ? JADE : EMBER, lag = who === 'jade' ? 0 : 0.3;
    const strip = !moving ? undefined : pose === 'walk' ? WALK[who] : art[pose];
    // The attack stops on the frame where the strike lands.
    const clock = pose === 'attack' ? Math.min(clash, (strip?.hit ?? 5) / (strip?.fps ?? 24)) : pose === 'idle' ? t + lag : now.walk + lag;
    return <Beast strip={strip} still={art.still as number} clock={clock} size={cs} once={pose === 'attack'} flip={who === 'ember'} />;
  };

  const flicker = 0.85 + 0.3 * Math.sin(t * 31) * Math.sin(t * 17), star = th * 2.6 * flicker;
  const drop = clamp((clash - DROP) / (LAND - DROP)), scale = 1 + (1 - drop * drop * drop) * 1.9 + (clash > LAND ? 0.035 * Math.exp(-(clash - LAND) * 9) * Math.cos((clash - LAND) * 34) : 0);
  const pw = L.plateW, ph = pw / 2.01, burst = cs * 1.7;

  return (
    <View accessibilityLabel="Loading" accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }} style={[abs, { left: 0, top: 0, width: W, height: H, transform: [{ translateX: jolt(0) }, { translateY: jolt(1) }] }]}>
      <Image source={ARENA} resizeMode="cover" fadeDuration={0} style={[abs, { left: -W * 0.1, top: -H * 0.1, width: W * 1.2, height: H * 1.2 }]} />

      {fade > 0 ? (
        <>
          <View style={[abs, { left: xj - cs / 2, top: feet - cs * GROUND, opacity: fade }]}>{beast('jade')}</View>
          <View style={[abs, { left: xe - cs / 2, top: feet - cs * GROUND, opacity: fade }]}>{beast('ember')}</View>
        </>
      ) : null}

      <View style={[abs, { left: bx, top: by, width: L.barW, height: barH }]}>
        <Image source={LOADING_BAR.frame} resizeMode="stretch" fadeDuration={0} style={[abs, { left: 0, top: 0, width: L.barW, height: barH }]} />
        <Energy art={GREEN} left={tx0} width={half * p} top={TRACK.y0 * k} h={th} from={tx0} flow={t * th * 0.9} />
        <Energy art={RED} left={tx1 - half * p} width={half * p} top={TRACK.y0 * k} h={th} from={tx0} flow={-t * th * 0.9} />
        <Image source={BAR_OPEN} resizeMode="stretch" fadeDuration={0} style={[abs, { left: 0, top: 0, width: L.barW, height: barH }]} />
        {p > 0.01 ? (
          <>
            <View style={[abs, { left: tx0 + half * p - star / 2, top: TRACK.mid * k - star / 2 }]}><StripView strip={HIT_JADE} clock={0} size={star} once /></View>
            <View style={[abs, { left: tx1 - half * p - star / 2, top: TRACK.mid * k - star / 2 }]}><StripView strip={HIT_EMBER} clock={0} size={star} once /></View>
          </>
        ) : null}
      </View>

      {clash < DROP ? <Image source={WORD_LOADING.image} resizeMode="contain" fadeDuration={0} style={[abs, { left: (W - L.word) / 2, top: L.wy - L.word / WORD_LOADING.ratio / 2, width: L.word, height: L.word / WORD_LOADING.ratio, opacity: clash < 0 ? 0.82 + 0.18 * Math.sin(t * 4) : clamp(1 - clash / DROP) }]} /> : null}

      <View style={[abs, { left: (W - pw) / 2, top: L.py - ph / 2, width: pw, height: ph, alignItems: 'center' }]}>
        <Image source={SKIN['panel-info']} resizeMode="stretch" fadeDuration={0} style={[abs, { left: 0, top: 0, width: pw, height: ph }]} />
        <Image source={WORD_TIP.image} resizeMode="contain" fadeDuration={0} style={{ marginTop: ph * 0.17, height: ph * 0.17, width: ph * 0.17 * WORD_TIP.ratio }} />
        <View style={{ width: pw * 0.74, height: ph * 0.48, alignItems: 'center', justifyContent: 'center' }}>
          <T size={L.font} color="#ffe9a6" shade lines={3} style={{ textAlign: 'center' }}>{tip}</T>
        </View>
      </View>

      {clash >= HIT && (clash - HIT) * HIT_JADE.fps < HIT_JADE.frames ? (
        <>
          <View style={[abs, { left: W / 2 - burst * 0.62, top: feet - cs * 0.42 - burst / 2 }]}><StripView strip={HIT_JADE} clock={clash - HIT} size={burst} once /></View>
          <View style={[abs, { left: W / 2 - burst * 0.38, top: feet - cs * 0.42 - burst / 2, transform: [{ scaleX: -1 }] }]}><StripView strip={HIT_EMBER} clock={clash - HIT} size={burst} once /></View>
        </>
      ) : null}
      {clash >= HIT && clash < HIT + 0.22 ? <View pointerEvents="none" style={[abs, { left: -W, top: -H, width: W * 3, height: H * 3, backgroundColor: '#ffecaa', opacity: 0.75 * (1 - (clash - HIT) / 0.22) }]} /> : null}

      {clash >= DROP ? (
        <View style={[abs, { left: (W - L.logo) / 2, top: L.ly - L.logo / 2, opacity: clamp((clash - DROP) / 0.09), transform: [{ scale }] }]}>
          <LiveLogo size={L.logo} first={LAND - DROP} />
        </View>
      ) : null}
      {clash >= LAND && (clash - LAND) * DUST.fps < DUST.frames ? (
        <>
          <View style={[abs, { left: W / 2 - L.logo * 0.67, top: L.ly + L.logo * 0.18, transform: [{ scaleX: -1 }] }]}><StripView strip={DUST} clock={clash - LAND} size={L.logo * 0.5} once /></View>
          <View style={[abs, { left: W / 2 + L.logo * 0.17, top: L.ly + L.logo * 0.18 }]}><StripView strip={DUST} clock={clash - LAND} size={L.logo * 0.5} once /></View>
        </>
      ) : null}

      {moving ? null : <View pointerEvents="none" style={[abs, { width: 1, height: 1, overflow: 'hidden', opacity: 0.01 }]}>{MOVING.map((s, i) => <Image key={i} source={s.sheet} fadeDuration={0} resizeMethod="scale" onLoad={() => { arrived.current.add(i); if (arrived.current.size === MOVING.length) setMoving(true); }} style={{ width: 4, height: 4 }} />)}</View>}
    </View>
  );
}
