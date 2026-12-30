// A card whose pieces move by themselves: the place behind the bug, the bug, the frame and its jewel.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Image, PanResponder, View } from 'react-native';
import { artOf, BURST_ART, burstOf, CARD_AIR, CARD_HORNS, CARD_LIGHT, type CardArt, type Strip } from '../art';
import { attackSound, playSfx } from '../audio/sfx';
import { type BugId, BUGS, formOf } from '../game/data';
import { dragOf, useStage } from './stage';
import { muzzleOf, Sprite, StripView, Warm } from './Sprite';

export const CARD_RATIO = 720 / 1020;
/** How far each layer slides, in card pixels, when the card is tilted all the way. */
const DEPTH = { scene: -14, glass: 0, frame: 0, shadow: 6, bug: 12, crest: 4, badge: 2, stage: 2, name: 2 };
const TILT = 11; // degrees
const TILE = 560;
const lightOf = (card: CardArt) => CARD_LIGHT[card.kind === 'guardian' ? `guardian-${card.rarity}` : card.rarity];
const at = (r: number[], k: number) => ({ position: 'absolute', left: r[0] * k, top: r[1] * k, width: r[2] * k, height: r[3] * k }) as const;
const wrap = (v: number, n: number) => ((v % n) + n) % n;

/** Seconds since mounting, updated every frame or, with `fps`, less often. */
function useClock(fps = 60) {
  const [t, set] = useState(0);
  useEffect(() => {
    let raf = 0, shown = -1;
    const start = performance.now();
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const n = Math.floor(((performance.now() - start) / 1000) * fps);
      if (n !== shown) { shown = n; set(n / fps); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fps]);
  return t;
}

function Light({ strip, clock, w }: { strip: Strip; clock: number; w: number }) {
  const cw = Math.round(w), ch = Math.round(w / CARD_RATIO), cols = strip.cols!, n = Math.floor(clock * strip.fps) % strip.frames;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: cw, height: ch, overflow: 'hidden' }}>
      <Image source={strip.sheet} fadeDuration={0} resizeMode="stretch" resizeMethod="scale" style={{ width: cw * cols, height: ch * Math.ceil(strip.frames / cols), transform: [{ translateX: -(n % cols) * cw }, { translateY: -Math.floor(n / cols) * ch }] }} />
    </View>
  );
}

/** The frame light over a card in the grid. Only the two highest rarities have it there. */
export const GridLight = memo(function GridLight({ card, w }: { card: CardArt; w: number }) {
  const clock = useClock(12);
  return <Light strip={lightOf(card)} clock={clock} w={w} />;
});

export function LivingCard({ card, w }: { card: CardArt; w: number }) {
  const k = w / 720;
  const t = useClock();
  const stage = useStage();
  const drag = useRef<{ x: number; y: number } | null>(null);
  const eased = useRef({ x: 0, y: 0 });
  const [replay, setReplay] = useState(0.55);
  const now = useRef(0);
  now.current = t;

  const isBug = card.id in BUGS; // some characters are painted before they can fight
  const art = isBug ? artOf(card.id as BugId, card.stage) : null;
  const strike = art?.attack;
  const strikeAt = strike ? (strike.hit ?? strike.frames / 2) / strike.fps : 0.2;
  const lasts = strike ? strike.frames / strike.fps : 0.5;

  // Dragging tilts the card; a tap makes the bug attack again.
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => { const d = dragOf(stage, g), k = stage.u / w; drag.current = { x: Math.max(-1, Math.min(1, d.x * k * 2.2)), y: Math.max(-1, Math.min(1, d.y * k * 1.7)) }; },
    onPanResponderRelease: (_, g) => { drag.current = null; if (Math.hypot(g.dx, g.dy) < 8) setReplay(now.current); },
    onPanResponderTerminate: () => { drag.current = null; },
  }), [w, stage]);

  useEffect(() => {
    if (!isBug) return;
    const wait = Math.max(0, replay + strikeAt - now.current);
    const id = setTimeout(() => playSfx(attackSound(card.id as BugId)), wait * 1000);
    return () => clearTimeout(id);
  }, [replay, isBug, strikeAt, card.id]);

  const calm = card.rarity === 'N' ? 0.35 : 0.6;
  const goal = drag.current ?? { x: Math.sin(t * 0.9) * calm, y: Math.sin(t * 0.63 + 1) * calm * 0.7 };
  const e = eased.current;
  e.x += (goal.x - e.x) * 0.12; e.y += (goal.y - e.y) * 0.12;
  const slide = (depth: number) => [{ translateX: e.x * depth * k }, { translateY: e.y * depth * k }];

  const air = CARD_AIR[card.types[0]];
  const since = t - replay;
  const acting = since >= 0 && since < lasts;
  const breath = Math.sin(t * 2.4);
  const light = lightOf(card);
  const muzzle = isBug && formOf(card.id as BugId, card.stage).shot ? BURST_ART[burstOf('muzzle', card.id as BugId)] : null;
  const grow = t < 0.3 ? 0.8 + 0.2 * (1 - (1 - t / 0.3) ** 3) : 1;

  return (
    <View
      {...pan.panHandlers} accessible accessibilityLabel={`${card.name}. Drag to tilt it, tap to see its attack.`}
      style={{ width: w, height: w / CARD_RATIO, opacity: Math.min(1, t / 0.12), transform: [{ perspective: w * 2.6 }, { rotateY: `${e.x * TILT}deg` }, { rotateX: `${-e.y * TILT}deg` }, { scale: grow }] }}
    >
      {card.rarity === 'UR' ? <Image source={CARD_HORNS.image} fadeDuration={0} style={[at(CARD_HORNS.r, k), { transform: slide(-6) }]} /> : null}
      {card.layers.map((l, i) => {
        if (l.k === 'scene') {
          const c = l.clip!;
          const flash = (t * 1000) % 4300;
          return (
            <View key={i} style={[at(c, k), { overflow: 'hidden' }]}>
              <Image source={l.image} fadeDuration={0} resizeMode="stretch" style={[at([l.r[0] - c[0], l.r[1] - c[1], l.r[2], l.r[3]], k), { transform: [...slide(DEPTH.scene), { scale: 1.08 }] }]} />
              {air.flash
                ? flash < 120 || (flash > 190 && flash < 260)
                  ? <><View style={[at([0, 0, c[2], c[3]], k), { backgroundColor: '#dff2ff40' }]} /><Image source={air.sheet} fadeDuration={0} resizeMode="stretch" style={[at([c[2] * (0.1 + 0.55 * wrap(Math.floor(t / 4.3) * 0.37, 1)), 0, c[3] * 0.38, c[3] * 0.76], k), { opacity: air.opacity }]} /></>
                  : null
                : [0, 1, 2, 3].map((n) => (
                  <Image key={n} source={air.sheet} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', width: TILE * k + 0.5, height: TILE * k + 0.5, opacity: air.opacity, transform: [{ translateX: (wrap(air.dx * t, TILE) - TILE * (n % 2)) * k }, { translateY: (wrap(air.dy * t, TILE) - TILE * (n >> 1)) * k }] }} />
                ))}
            </View>
          );
        }
        const move = slide(DEPTH[l.k]);
        if (l.k === 'bug') {
          const size = l.r[2] * k;
          // Breathing: the feet stay put while the body rises and settles.
          const rise = 1 + breath * 0.012;
          const hop = !isBug && acting ? Math.sin((since / lasts) * Math.PI) : 0;
          const m = art && muzzleOf(art, size);
          return (
            <View key={i} style={[at(l.r, k), { transform: move }]}>
              {acting && art?.attack
                ? <Sprite art={{ ...art, still: l.image }} pose="attack" clock={since} size={size} once />
                : <Image source={l.image} fadeDuration={0} style={{ width: size, height: size, transform: [{ translateY: (1 - rise) * size * 0.44 - hop * size * 0.05 }, { scaleY: rise }, { scale: 1 + hop * 0.06 }, { rotate: `${Math.sin(t * 1.2) * 0.5}deg` }] }} />}
              {muzzle && m && since > strikeAt && since < strikeAt + muzzle.frames / muzzle.fps ? (
                <View pointerEvents="none" style={{ position: 'absolute', left: size / 2 + m.dx - size * 0.12, top: size * 0.94 - m.up - size * 0.28 }}>
                  <StripView strip={muzzle} clock={since - strikeAt} size={size * 0.56} once />
                </View>
              ) : null}
            </View>
          );
        }
        const beat = l.k === 'crest' && card.rarity !== 'N' ? 1 + Math.max(0, breath) * 0.03 : 1;
        return [
          <Image key={i} source={l.image} fadeDuration={0} resizeMode="stretch" style={[at(l.r, k), { transform: [...move, { scale: beat }] }]} />,
          l.k === 'frame' && light ? <Light key="light" strip={light} clock={t} w={w} /> : null,
        ];
      })}
      {isBug ? <Warm forms={`${card.id}:${card.stage}`} /> : null}
    </View>
  );
}
