// The arena duel: choose a deck, pick 1 of 3 cards back and forth with the rival, set a formation, and watch the fight.
// The rules are in game/arena.ts and the floor is painted by show.ts; this file is the bars, cards and buttons around it.
//   <ArenaDuel deck={chosenDeck()} onQuit={...} onFormation={(f) => setFormation(i, f)} onResult={({ won }) => ...} />
// Without a deck it offers three ready ones. It is an upright screen and fits itself into whatever stage it is given.
import { mark } from '../speedLog';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, Image, type ImageSourcePropType, PanResponder, Pressable, Text, View } from 'react-native';
import { pauseMusic, setMusic } from '../../../assets/music';
import { CARDS, GUARDIAN_ART, WORDS } from '../../art';
import type { GuardianId } from '../../game/data';
import { playSfx } from '../../audio/sfx';
import { type ArenaDeck, DECKS, type Order, ORDERS, type Formation, HEARTS, kindOf, plainId, POWER, type PowerId, type Rival, type Side, type Tally } from '../../game/arena';
import { useBack } from '../back';
import { type CanvasHandle, PackCanvas } from '../packs/PackCanvas';
import type { Pen } from '../pen';
import { useStage } from '../stage';
import { type ArenaId, ARENAS, CREAM, type FortId, FORTS, GOLD, GREEN, POWER_ART, SCREEN, STUMP, UI } from './art';
import { clearCorners, Duel, layFloor, METER, pack, type ShapeName, stillOf, STONE } from './show';

export type { ArenaDeck, Formation } from '../../game/arena';
export interface ArenaResult extends Tally { /** Creature ids of the cards won from the middle. */ prizes: string[] }
/** A set rival, as the travel map sends one: its cards, its leader, how strong it is and what to call it. */
export type ArenaRival = { deck: ArenaDeck; name?: string } & Rival;
interface Props {
  /** The deck to play. Left out, the player chooses one of three ready decks first. */
  deck?: ArenaDeck | null;
  /** The player leaves. `playing` says a match was under way, which a set rival counts as lost. */
  onQuit: (playing?: boolean) => void;
  /** A set rival instead of a ready deck. Its match can't be restarted, and it ends with onResult: the end screen is the caller's. */
  rival?: ArenaRival;
  /** The arena skin, and the fortress at each end. Left out: the stump, whose gates are painted in. A fortress shows only on arenas without painted gates. */
  arena?: ArenaId; fort?: FortId; rivalFort?: FortId;
  /** A trial: 'corners' stands each fortress behind its own army, yours at the bottom left and the rival's at the top right, turned towards the fight. */
  gates?: 'ends' | 'corners';
  /** The player set a formation: null for rows, a ready shape, or three drawn lines. */
  onFormation?: (f: Formation) => void;
  /** The match is over. Called once, before the end screen. */
  onResult?: (r: ArenaResult) => void;
}

const SIDES: Side[] = ['you', 'foe'];
const SHAPE_NAMES: ShapeName[] = ['rows', 'wedge', 'pincer', 'draw'];
const FLOOR_Y = (STUMP.floor[2] + STUMP.floor[3]) / 2;
const cardOf = (id: string) => CARDS.find((c) => c.id === id && c.stage === 1) ?? CARDS.find((c) => c.id === id);
const bugOf = (id: string) => cardOf(id)?.layers.find((l) => l.k === 'bug')?.image;

/** Words in the game's lettering. Sizes are in the screen's own points. */
function Tx({ k, size, color = CREAM, children, style, lines }: { k: number; size: number; color?: string; children: ReactNode; style?: object; lines?: number }) {
  return <Text selectable={false} allowFontScaling={false} numberOfLines={lines} style={[{ fontFamily: 'SairaCondensed_800ExtraBold', fontSize: size * k, lineHeight: size * 1.12 * k, color, textAlign: 'center', textShadowColor: '#000d', textShadowOffset: { width: 0, height: 1.5 * k }, textShadowRadius: 3 * k }, style]}>{children}</Text>;
}
function Btn({ k, label, art, w, h, size, onPress, testID, style }: { k: number; label: string; art: ImageSourcePropType; w: number; h: number; size: number; onPress: () => void; testID?: string; style?: object }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [{ width: w * k, height: h * k, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] }, style]}>
      <Image source={art} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: 0, top: 0, width: w * k, height: h * k }} />
      <Tx k={k} size={size} color={GOLD} lines={1}>{label.toUpperCase()}</Tx>
    </Pressable>
  );
}

/** Where several creatures stand on one card, as parts of its width. */
const SPREAD: Record<number, number[][]> = { 1: [[0, 0]], 2: [[-0.15, -0.1], [0.15, 0.12]], 3: [[0, -0.15], [-0.2, 0.13], [0.2, 0.13]], 4: [[-0.19, -0.12], [0.19, -0.12], [-0.19, 0.16], [0.19, 0.16]], 5: [[-0.2, -0.16], [0.2, -0.16], [0, 0], [-0.2, 0.17], [0.2, 0.17]] };
/** A card that adds a whole group, or a power-up. `w` is its width in real pixels; places are on a 720 by 1020 card. */
function ArenaCard({ id, n, w }: { id: string; n: number; w: number }) {
  const s = w / 720, box = (r: number[]) => ({ position: 'absolute' as const, left: r[0] * s, top: r[1] * s, width: r[2] * s, height: r[3] * s });
  const card = cardOf(id);
  if (!card) {
    return (
      <View style={{ width: w, height: w * (1020 / 720) }}>
        <View style={[box([98, 182, 520, 650]), { overflow: 'hidden' }]}><Image source={UI.powerScene} fadeDuration={0} resizeMode="cover" style={box([-65, 0, 650, 650])} /></View>
        <Image source={UI.powerFrame} fadeDuration={0} resizeMode="stretch" style={box([0, 0, 720, 1020])} />
        <Image source={POWER_ART[id as PowerId]} fadeDuration={0} style={box([190, 300, 340, 340])} />
        <View style={box([60, 850, 600, 90])}><Tx k={s} size={78} color={GOLD} lines={1}>{POWER[id as PowerId]?.name.toUpperCase()}</Tx></View>
      </View>
    );
  }
  const shown = Math.min(5, n), size = shown > 4 ? 0.5 : shown > 3 ? 0.56 : shown > 1 ? 0.62 : 0.9;
  return (
    <View style={{ width: w, height: w * (1020 / 720) }}>
      {card.layers.map((l, i) => {
        if (l.k === 'shadow' || l.k === 'badge' || l.k === 'stage') return null;
        if (l.k === 'scene') { const c = l.clip ?? l.r; return <View key={i} style={[box(c), { overflow: 'hidden' }]}><Image source={l.image} fadeDuration={0} resizeMode="stretch" style={box([l.r[0] - c[0], l.r[1] - c[1], l.r[2], l.r[3]])} /></View>; }
        if (l.k === 'bug') return SPREAD[shown].map(([dx, dy], j) => <Image key={`${i}-${j}`} source={l.image} fadeDuration={0} style={box([l.r[0] + (l.r[2] * (1 - size)) / 2 + dx * 720, l.r[1] + (l.r[3] * (1 - size)) / 2 + dy * 720 + (shown > 1 ? 40 : 0), l.r[2] * size, l.r[3] * size])} />);
        return <Image key={i} source={l.image} fadeDuration={0} resizeMode="stretch" style={box(l.r)} />;
      })}
      <View style={{ position: 'absolute', right: w * 0.11, bottom: w * 0.29 }}><Tx k={s} size={190} color={GOLD}>+{n}</Tx></View>
    </View>
  );
}

/** A heart gem. When it is lost it swells, then pops. */
function Heart({ side, full, k }: { side: Side; full: boolean; k: number }) {
  const [shown, setShown] = useState(full), [grow] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (full === shown) return;
    if (full) { setShown(true); return; }
    playSfx('heart_swell');
    const swell = Animated.timing(grow, { toValue: 2.4, duration: 850, easing: Easing.in(Easing.quad), useNativeDriver: false });
    swell.start(({ finished }) => { if (!finished) return; playSfx('heart_pop'); setShown(false); Animated.timing(grow, { toValue: 1, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(); });
    return () => swell.stop();
  }, [full, shown, grow]);
  return <Animated.Image source={shown ? UI.heart[side] : UI.heart.empty} fadeDuration={0} style={{ width: 30 * k, height: 33 * k, marginHorizontal: 0.5 * k, zIndex: full === shown ? 0 : 5, transform: [{ scale: grow }] }} />;
}

/** The big word that slams into the middle and fades. */
function Call({ call, k }: { call: NonNullable<Duel['call']>; k: number }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => { t.setValue(0); Animated.timing(t, { toValue: 1, duration: call.ms, easing: Easing.linear, useNativeDriver: false }).start(); }, [call.at, call.ms, t]);
  const word = call.word ? WORDS[call.word] : undefined;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', opacity: t.interpolate({ inputRange: [0, 0.18, 0.8, 1], outputRange: [0, 1, 1, 0] }), transform: [{ scale: t.interpolate({ inputRange: [0, 0.18, 0.8, 1], outputRange: [2.2, 1, 1.05, 1.1] }) }] }}>
      {word ? <Image source={word.image} fadeDuration={0} resizeMode="contain" style={{ width: 250 * k, height: (250 / word.ratio) * k }} /> : <Tx k={k} size={44} color={GOLD}>{call.text ?? 'FIGHT!'}</Tx>}
    </Animated.View>
  );
}

export function ArenaDuel({ deck, rival, arena = 'stump', fort, rivalFort, gates = 'ends', onQuit, onFormation, onResult }: Props) {
  const stage = useStage(), W = stage.w * stage.u, H = stage.h * stage.u, k = Math.min(W / SCREEN.w, H / SCREEN.h);
  const [game, setGame] = useState<{ duel: Duel; n: number } | null>(null);
  const [cover, setCover] = useState<'pause' | Side | null>(null), [away, setAway] = useState(false);
  const [, redraw] = useState(0);
  clearCorners(gates === 'corners' && !ARENAS[arena].gates);
  const [view] = useState(() => ({ x: new Animated.Value(0), y: new Animated.Value(0), zoom: new Animated.Value(1), was: '' }));
  // An arena's layer of light breathes slowly.
  const [glow] = useState(() => new Animated.Value(0.35));
  const lit = !!ARENAS[arena].glow;
  useEffect(() => {
    if (!lit) return;
    const loop = Animated.loop(Animated.sequence([Animated.timing(glow, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(glow, { toValue: 0.35, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true })]));
    loop.start(); return () => loop.stop();
  }, [lit, glow]);
  const handle = useRef<CanvasHandle>(null), shown = useRef(''), told = useRef<Duel | null>(null);
  const duel = game?.duel ?? null, ended = !!duel?.ended;

  const start = useCallback((d: ArenaDeck | string) => {
    const next = new Duel(d, ((Date.now() % 1e9) + 1) >>> 0, onFormation, rival);
    (globalThis as { benchArena?: (d: Duel, fill: typeof pack, lay: typeof layFloor) => void }).benchArena?.(next, pack, layFloor);
    playSfx('match_found'); setCover(null); setGame((g) => ({ duel: next, n: (g?.n ?? 0) + 1 }));
  }, [onFormation, rival]);
  // A built deck starts at once.
  useEffect(() => { if (deck && !game) start(deck); }, [deck, game, start]);

  const held = cover !== null || away;
  useEffect(() => {
    if (!duel) return;
    let raf = 0, last = 0;
    const frame = (ms: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, last ? (ms - last) / 1000 : 0); last = ms;
      mark(duel.m.phase === 'fight' ? 'Arena fight' : duel.forming ? 'Arena formation' : 'Arena cards');
      duel.tick(dt, held);
      handle.current?.draw();
      const c = duel.cam, z = c.zoom, [l, t, w, h] = STUMP.at, seen = `${z.toFixed(3)},${c.x.toFixed(1)},${c.y.toFixed(1)}`;
      if (seen !== view.was) {
        view.was = seen;
        // Grown about its middle, then moved so that the point the camera looks at sits in the middle of the floor.
        view.zoom.setValue(z); view.x.setValue((((l - c.x) * z + 180) + (w * z) / 2 - (l + w / 2)) * k); view.y.setValue((((t - c.y) * z + FLOOR_Y) + (h * z) / 2 - (t + h / 2)) * k);
      }
      const key = duel.hudKey();
      if (key !== shown.current) { shown.current = key; redraw((n) => n + 1); }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [duel, held, k, view]);
  useEffect(() => { const sub = AppState.addEventListener('change', (s) => setAway(s !== 'active')); return () => sub.remove(); }, []);
  useEffect(() => {
    if (!duel || !ended || told.current === duel) return;
    told.current = duel;
    onResult?.({ ...duel.m.tally(), prizes: [...duel.m.prizes] });
  }, [duel, ended, onResult]);

  const track = !duel || ended ? null : duel.m.showdown ? 'final' : 'battle';
  useEffect(() => setMusic(track), [track]);
  useEffect(() => pauseMusic(held), [held]);
  useEffect(() => () => { pauseMusic(false); setMusic(null); }, []);
  useBack(() => { if (!duel || ended) onQuit(false); else { playSfx(cover ? 'ui_close' : 'ui_open'); setCover(cover ? null : 'pause'); } });

  const paint = useMemo(() => (pen: Pen) => duel?.paint(pen, k), [duel, k]);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => duel?.strokeStart(e.nativeEvent.locationX / k, e.nativeEvent.locationY / k),
    onPanResponderMove: (e) => duel?.strokeMove(e.nativeEvent.locationX / k, e.nativeEvent.locationY / k),
    onPanResponderRelease: () => { duel?.strokeEnd(); redraw((n) => n + 1); },
    onPanResponderTerminate: () => { duel?.strokeEnd(); redraw((n) => n + 1); },
  }), [duel, k]);

  const at = (x: number, y: number, w?: number, h?: number) => ({ position: 'absolute' as const, left: x * k, top: y * k, ...(w === undefined ? {} : { width: w * k }), ...(h === undefined ? {} : { height: h * k }) });
  const fill = { position: 'absolute' as const, left: 0, top: 0, right: 0, bottom: 0 };
  const Cover = ({ children }: { children: ReactNode }) => <View accessibilityViewIsModal style={[fill, { backgroundColor: '#080905d8', alignItems: 'center', justifyContent: 'center', padding: 14 * k }]}>{children}</View>;
  const Say = ({ children }: { children: ReactNode }) => <Text allowFontScaling={false} style={{ fontFamily: 'SairaCondensed_600SemiBold', fontSize: 18 * k, lineHeight: 22 * k, color: '#efe6cc', textAlign: 'center', marginHorizontal: 8 * k, marginBottom: 12 * k }}>{children}</Text>;
  const m = duel?.m, step = duel?.step ?? null, cardW = 116;

  return (
    <View style={{ position: 'absolute', left: (W - SCREEN.w * k) / 2, top: (H - SCREEN.h * k) / 2, width: SCREEN.w * k, height: SCREEN.h * k, overflow: 'hidden', backgroundColor: '#0c0d09' }}>
      {/* The arena's painting follows the camera without the bars being drawn again. */}
      <Animated.View pointerEvents="none" style={[at(STUMP.at[0], STUMP.at[1], STUMP.at[2], STUMP.at[3]), { transform: [{ translateX: view.x }, { translateY: view.y }, { scale: view.zoom }] }]}>
        <Image source={ARENAS[arena].image} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} />
        {ARENAS[arena].glow ? <Animated.Image source={ARENAS[arena].glow!} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', opacity: glow }} /> : null}
        {ARENAS[arena].gates ? null : ([[rivalFort && FORTS[rivalFort].foe, 'foe'], [fort && FORTS[fort].you, 'you']] as const).map(([g, s]) => {
          if (!g) return null;
          // In its corner a gate is a little smaller, slid across behind its army and turned to face the fight.
          const corner = gates === 'corners', k2 = corner ? 0.78 : 1, w = (g.box[2] / 1152) * k2, h = (g.box[3] / 2048) * k2;
          const cx = corner ? (s === 'you' ? 0.255 : 0.745) : (g.box[0] + g.box[2] / 2) / 1152, cy = (g.box[1] + g.box[3] / 2) / 2048 + (corner ? (s === 'you' ? -0.012 : 0.075) : 0);
          return <Image key={s} source={g.image} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: `${(cx - w / 2) * 100}%`, top: `${(cy - h / 2) * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, transform: corner ? [{ rotate: '17deg' }] : [] }} />;
        })}
      </Animated.View>
      {duel && m ? (
        <>
          <PackCanvas key={game!.n} w={SCREEN.w * k} h={SCREEN.h * k} paint={paint} handle={handle} />
          {duel.forming && duel.shapeName === 'draw' ? <View {...pan.panHandlers} testID="arena-draw" accessible accessibilityLabel="Draw a line on your half of the arena" style={at(0, 0, SCREEN.w, SCREEN.h)} /> : null}

          {/* Top bar */}
          <Image source={UI.board} fadeDuration={0} resizeMode="stretch" style={at(0, 2, 360, 90)} />
          <View pointerEvents="none" style={at(4, 32.5, 146)}><Tx k={k} size={18} color={GOLD} lines={1}>YOU</Tx></View>
          <View pointerEvents="none" style={at(210, 32.5, 146)}><Tx k={k} size={rival?.name && rival.name.length > 10 ? 15 : 18} color={GOLD} lines={1}>{(rival?.name ?? 'Rival').toUpperCase()}</Tx></View>
          <View pointerEvents="none" accessibilityLabel={`Round ${m.round}`} style={at(143, 28, 74)}><Tx k={k} size={12.5}>ROUND</Tx><Tx k={k} size={26} color={GOLD} style={{ marginTop: -5 * k }}>{m.round}</Tx></View>
          <View pointerEvents="none" accessibilityLabel={`You have ${m.hearts.you} hearts`} style={[at(18, 66), { flexDirection: 'row' }]}>{Array.from({ length: HEARTS }, (_, i) => <Heart key={`${game!.n}-${i}`} side="you" k={k} full={i < m.hearts.you} />)}</View>
          <View pointerEvents="none" accessibilityLabel={`The rival has ${m.hearts.foe} hearts`} style={{ position: 'absolute', right: 18 * k, top: 66 * k, flexDirection: 'row' }}>{Array.from({ length: HEARTS }, (_, i) => <Heart key={`${game!.n}-${i}`} side="foe" k={k} full={i >= HEARTS - m.hearts.foe} />)}</View>
          <Pressable testID="arena-pause" accessibilityRole="button" accessibilityLabel="Pause" onPress={() => { playSfx('ui_open'); setCover('pause'); }} style={at(4, 104, 40, 41)}><Image source={UI.pause} fadeDuration={0} resizeMode="stretch" style={{ width: 40 * k, height: 40 * k }} /></Pressable>

          {/* Graveyards: tap one to see who rests there */}
          {(['you', 'foe'] as const).map((s) => (
            <Pressable key={s} testID={`arena-grave-${s}`} accessibilityRole="button" accessibilityLabel={`${s === 'you' ? 'Your' : 'The rival'} graveyard, ${duel.buried(s)} fallen`} onPress={() => { playSfx('ui_open'); setCover(s); }} style={[at(STONE[s].x, STONE[s].y, 64), { alignItems: 'center' }]}>
              <Image source={UI.grave} fadeDuration={0} style={{ width: 52 * k, height: 56 * k }} />
              <Tx k={k} size={20} color={GOLD} style={{ marginTop: -14 * k }}>{duel.buried(s)}</Tx>
            </Pressable>
          ))}

          {/* The three cards on offer */}
          {step && !duel.hide ? (
            <View style={[at(0, FLOOR_Y - 88, 360), { flexDirection: 'row', justifyContent: 'center', gap: 2 * k }]}>
              {step.offers.map((id, i) => (
                <Pressable key={`${m.round}-${m.steps.length}-${i}`} testID={`arena-card-${i}`} accessibilityRole="button" accessibilityLabel={`${duel.cardName(id)}. ${kindOf(id)?.does ?? POWER[id as PowerId]?.does ?? ''}`} onPress={() => { duel.choose(i); redraw((n) => n + 1); }} style={({ pressed }) => ({ width: cardW * k, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
                  <ArenaCard id={id} n={kindOf(id) ? m.size(id) : 0} w={cardW * k} />
                  {/* The painted name on a card this small can't be read, so it is said again below. */}
                  <Tx k={k} size={15.5} color={GOLD} lines={1} style={{ marginTop: -3 * k }}>{(kindOf(id)?.name ?? POWER[id as PowerId]?.name ?? '').toUpperCase()}</Tx>
                  <Tx k={k} size={14.5} color="#fff" lines={2} style={{ marginTop: -2 * k }}>{kindOf(id)?.does ?? POWER[id as PowerId]?.does}</Tx>
                </Pressable>
              ))}
            </View>
          ) : null}
          {/* What just happened, on a stone plate so it reads over creatures */}
          {duel.shownNote ? <View pointerEvents="none" style={[at(0, FLOOR_Y + 106, 360), { alignItems: 'center' }]}><View style={{ paddingHorizontal: 16 * k, paddingVertical: 5 * k }}><Image source={UI.gold} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', opacity: 0.92 }} /><Tx k={k} size={duel.shownNote.length > 30 ? 16 : 19} color={GOLD} lines={1}>{duel.shownNote}</Tx></View></View> : null}
          {duel.call && duel.clock - duel.call.at < duel.call.ms / 1000 ? <Call key={duel.call.at} call={duel.call} k={k} /> : null}

          {/* Bottom: look at the armies, the formation, Fight, and the time left */}
          {duel.picking ? <Pressable testID="arena-eye" accessibilityRole="button" accessibilityLabel={duel.hide ? 'Show the cards' : 'Hide the cards to see the armies'} onPress={() => { duel.toggleHide(); redraw((n) => n + 1); }} style={at(304, 636, 52, 54)}><Image source={UI.eye} fadeDuration={0} style={{ width: 52 * k, height: 54 * k }} /></Pressable> : null}
          {duel.forming ? (
            <>
              <Btn k={k} testID="arena-fight" label="Fight!" art={UI.green} w={160} h={54} size={25} onPress={() => { duel.fight(); redraw((n) => n + 1); }} style={at(100, 602)} />
              <View style={[at(0, 658, 360), { flexDirection: 'row', justifyContent: 'center', gap: 3 * k }]}>
                {SHAPE_NAMES.map((n) => {
                  const on = duel.shapeName === n;
                  return <Btn key={n} k={k} testID={`arena-shape-${n}`} label={n} art={on ? UI.green : UI.gold} w={84} h={42} size={on ? 18 : 16.5} onPress={() => { duel.setShape(n); redraw((x) => x + 1); }} style={{}} />;
                })}
              </View>
            </>
          ) : null}
          {/* The Royal's orders: one at a time, then they recharge */}
          {m.phase === 'fight' && m.royal.you ? (
            <View style={[at(0, 658, 360), { flexDirection: 'row', justifyContent: 'center', gap: 4 * k, opacity: m.canOrder('you') ? 1 : 0.55 }]}>
              {(Object.keys(ORDERS) as Order[]).map((o) => <Btn key={o} k={k} testID={`arena-order-${o}`} label={m.order.you === o ? `${ORDERS[o].name}!` : ORDERS[o].name} art={m.order.you === o ? UI.green : UI.gold} w={112} h={42} size={17} onPress={() => { duel.command(o); redraw((n) => n + 1); }} style={{}} />)}
            </View>
          ) : null}
          {/* Each side's Apex: its picture fills with the charge, and it is gone once it has come */}
          {SIDES.map((s) => (m.apex[s] && !m.apexCame[s] && m.phase !== 'over' ? (
            <View key={s} pointerEvents="none" accessibilityLabel={`${s === 'you' ? 'Your' : 'The rival'} Apex, ${duel.apexShare(s) * 5} percent charged`} style={at(METER[s].x, METER[s].y, 50, 62)}>
              <Image source={GUARDIAN_ART[m.apex[s] as GuardianId].still} fadeDuration={0} style={{ width: 46 * k, height: 46 * k, marginLeft: 2 * k, opacity: 0.45 + duel.apexShare(s) * 0.0275, transform: [{ scaleX: s === 'you' ? 1 : -1 }] }} />
              <Image source={UI.bar} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 48 * k, width: 50 * k, height: 12 * k }} />
              <View style={{ position: 'absolute', left: 3 * k, top: 51.5 * k, width: 44 * k * (duel.apexShare(s) / 20), height: 5 * k, backgroundColor: s === 'you' ? '#6fdc2a' : '#ee4a38' }} />
            </View>
          ) : null))}
          <View pointerEvents="none" accessibilityRole="text" style={at(0, 704, 360)}><Tx k={k} size={19} color={GOLD} lines={1}>{duel.ask}</Tx></View>
          <Image source={UI.bar} fadeDuration={0} resizeMode="stretch" style={at(44, 736, 272, 30)} />
          <View pointerEvents="none" style={[at(53, 745, 254 * duel.timeLeft, 12), { backgroundColor: m.phase === 'pick' && m.left < 6 ? '#ee5a2a' : '#6fdc2a', borderTopWidth: 3 * k, borderTopColor: m.phase === 'pick' && m.left < 6 ? '#ffd0a0' : '#d8ffa0' }]} />
        </>
      ) : null}

      {/* Screens over the arena */}
      {!duel && !deck ? (
        <Cover>
          <Tx k={k} size={30} color={GOLD}>CHOOSE YOUR DECK</Tx>
          <Say>Each round you and your rival take turns picking 1 of 3 cards, drawn at random from your deck. A card adds a whole group.</Say>
          <View style={{ flexDirection: 'row', gap: 4 * k, marginBottom: 30 * k }}>
            {Object.entries(DECKS).map(([id, d]) => (
              <Pressable key={id} testID={`arena-deck-${id}`} accessibilityRole="button" accessibilityLabel={`${d.name}. ${d.does}`} onPress={() => start(id)} style={({ pressed }) => ({ width: 108 * k, height: 164 * k, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
                <Image source={UI.deck} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', width: 108 * k, height: 164 * k }} />
                <View style={{ position: 'absolute', left: 17 * k, top: 30 * k, width: 74 * k, height: 86 * k, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' }}>
                  {d.creatures.map((c) => <Image key={c} source={bugOf(c)} fadeDuration={0} resizeMode="contain" style={{ width: 37 * k, height: 40 * k }} />)}
                </View>
                <Text allowFontScaling={false} numberOfLines={1} style={{ position: 'absolute', left: 0, right: 0, bottom: 11 * k, textAlign: 'center', fontFamily: 'SairaCondensed_800ExtraBold', fontSize: 16 * k, color: '#2a1a06' }}>{d.name}</Text>
                <View style={{ position: 'absolute', left: -2 * k, right: -2 * k, top: 166 * k }}><Tx k={k} size={15} lines={2}>{d.does}</Tx></View>
              </Pressable>
            ))}
          </View>
          <Say>Then set your formation and press Fight. The fallen go to the graveyard and stay there, unless a card brings them back.</Say>
          <Btn k={k} testID="arena-quit" label="Back" art={UI.gold} w={156} h={54} size={20} onPress={() => { playSfx('ui_close'); onQuit(false); }} />
        </Cover>
      ) : null}
      {duel && m && (cover === 'you' || cover === 'foe') ? (() => {
        const by: Record<string, number> = {};
        for (const r of m.grave[cover]) by[r.kind] = (by[r.kind] ?? 0) + 1;
        const list = Object.entries(by);
        return (
          <Cover>
            <Tx k={k} size={30} color={GOLD}>{cover === 'you' ? 'YOUR' : 'RIVAL'} GRAVEYARD</Tx>
            <Say>{list.length ? 'The fallen rest here until a card or a comeback brings them back.' : 'Nobody has fallen yet.'}</Say>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 * k, marginBottom: 14 * k }}>
              {list.map(([id, n]) => <View key={id} style={{ width: 78 * k, alignItems: 'center' }}><Image source={cardOf(plainId(id))?.image ?? stillOf(id)} fadeDuration={0} resizeMode="contain" style={{ width: 70 * k, height: 99 * k, opacity: 0.7 }} /><Tx k={k} size={16} color={GOLD} lines={2}>{n} {kindOf(id)?.name}</Tx></View>)}
            </View>
            <Btn k={k} testID="arena-close" label="Close" art={UI.gold} w={156} h={54} size={20} onPress={() => { playSfx('ui_close'); setCover(null); }} />
          </Cover>
        );
      })() : null}
      {duel && cover === 'pause' && !ended ? (
        <Cover>
          <Tx k={k} size={32} color={GOLD}>PAUSED</Tx>
          <View style={{ gap: 8 * k, marginTop: 12 * k }}>
            <Btn k={k} testID="arena-resume" label="Resume" art={UI.green} w={190} h={58} size={22} onPress={() => { playSfx('ui_close'); setCover(null); }} />
            {rival ? null : <Btn k={k} testID="arena-restart" label="Restart" art={UI.gold} w={190} h={58} size={22} onPress={() => start(duel.m.deck.you)} />}
            <Btn k={k} testID="arena-quit" label={rival ? 'Give up' : 'Quit'} art={UI.gold} w={190} h={58} size={22} onPress={() => { playSfx('ui_close'); onQuit(true); }} />
          </View>
        </Cover>
      ) : null}
      {duel && m && ended && !rival ? (() => {
        const won = m.over?.who === 'you', word = WORDS[won ? 'victory' : 'defeat'];
        return (
          <Cover>
            {word ? <Image source={word.image} fadeDuration={0} resizeMode="contain" style={{ width: 270 * k, height: (270 / word.ratio) * k, marginBottom: 6 * k }} /> : <Tx k={k} size={44} color={GOLD}>{won ? 'VICTORY' : 'DEFEAT'}</Tx>}
            <Say>{won ? 'Your rival ran out of hearts' : 'You ran out of hearts'} in round {m.round}.{m.prizes.length ? ` You won ${m.prizes.length === 1 ? 'a card' : `${m.prizes.length} cards`} from the middle:` : ''}</Say>
            {m.prizes.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 * k, marginBottom: 12 * k }}>{m.prizes.map((c, i) => <Image key={i} source={cardOf(c)?.image} fadeDuration={0} resizeMode="contain" accessibilityLabel={kindOf(c)?.name} style={{ width: 78 * k, height: 110 * k }} />)}</View> : null}
            <View style={{ flexDirection: 'row', gap: 8 * k }}>
              <Btn k={k} testID="arena-again" label="Play again" art={UI.green} w={156} h={54} size={20} onPress={() => start(m.deck.you)} />
              {deck ? <Btn k={k} testID="arena-quit" label="Menu" art={UI.gold} w={156} h={54} size={20} onPress={() => { playSfx('ui_close'); onQuit(); }} /> : <Btn k={k} testID="arena-decks" label="Change deck" art={UI.gold} w={156} h={54} size={20} onPress={() => { playSfx('ui_tap'); setGame(null); }} />}
            </View>
            {deck ? null : <Btn k={k} testID="arena-quit" label="Menu" art={UI.gold} w={156} h={54} size={20} style={{ marginTop: 8 * k }} onPress={() => { playSfx('ui_close'); onQuit(); }} />}
          </Cover>
        );
      })() : null}
    </View>
  );
}
