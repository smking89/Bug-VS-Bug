// The home screen: coins and name on top, one big mode picture to swipe, one FIGHT button, and five
// tabs at the bottom. It takes the place of the title screen's wall of buttons and takes the same props.
import { mark } from '../speedLog';
import { useMemo, useRef, useState } from 'react';
import { Animated, Image, PanResponder, Pressable, View } from 'react-native';
import { artOf, CARDS, COIN, GUARDIAN_ART, SKIN, WORDS } from '../../art';
import { playSfx } from '../../audio/sfx';
import { BUGS, type BugId, GUARDIANS } from '../../game/data';
import { CRYSTALS_ON } from '../../game/decks';
import type { Mode } from '../../game/engine';
import { useSave } from '../../save';
import { T } from '../kit';
import { CARD_RATIO } from '../LivingCard';
import { CREAM, GOLD_WORD, GOOD, navOf, short, SIZE, widthOf } from '../plates';
import { dragOf, useStage } from '../stage';
import { useQuality } from '../../quality';
import { ARROW, GEAR, GLOW_CHOSEN, MODE_ART, NAV_BAR, NAV_CHOSEN, NAV_ICON, PASS_ICON } from './art';
import { Counter, MainButton, PlainButton, Plate, PlateWord, QuietTab, useSweep } from './Plate';

export interface HomeProps {
  /** The arena duel, the main way to play. */ onDuel: () => void;
  /** The travel map of kingdoms and realms. */ onKingdoms: () => void;
  /** Deck building for the arena duel. */ onDecks: () => void;
  /** Opening packs. */ onPacks: () => void;
  /** Friends, trading and the account. */ onOnline: () => void;
  onShop: () => void; onSettings: () => void; /** Only when the test tools are on. */ onTools?: () => void;
  name: string; /** The next lesson, while there is one. */ lesson?: number; onName: () => void; onLesson: () => void;
  onPlay: (mode: Mode) => void; onClash: () => void; onCampaign: () => void; onTeam: () => void; onCards: () => void;
  /** The Kingdom Pass screen. Without it the banner says Soon. */ onPass?: () => void;
}

type ModeId = keyof typeof MODE_ART;
const MODES: { id: ModeId; name: string; note: string; soon?: boolean }[] = [
  { id: 'arena', name: 'Arena duel', note: 'Draft your army. Best of three hearts' },
  { id: 'map', name: 'Kingdom map', note: 'Travel the realms. Beat the bosses' },
  { id: 'lawn', name: 'Lawn wars', note: 'Campaign, 12 waves or Infinite war' },
  { id: 'zombie', name: 'Zombie mode', note: 'The fallen rise. Last until dawn' },
  { id: 'team', name: 'Team deathmatch', note: 'Green against red. First to 50' },
  { id: 'daily', name: 'Daily challenge', note: 'Coming soon', soon: true },
];
/** The names the repository's scripts find the FIGHT button by, one for each mode. */
const FIGHT_ID: Record<ModeId, string> = { arena: 'duel', map: 'kingdoms', lawn: 'lawn', zombie: 'zombie', team: 'clash', daily: 'fight-soon' };
/** The mode last looked at, kept while the game is open. */
let lastMode = 0;
type Tab = 'home' | 'cards';
let lastTab: Tab = 'home';

export function HomeScreen(p: HomeProps) {
  const { u, w, h } = useStage();
  const { coins, crystals } = useSave();
  const [tab, setTabNow] = useState<Tab>(lastTab);
  const setTab = (t: Tab) => { lastTab = t; setTabNow(t); };
  const nav = navOf(w);
  mark(tab === 'cards' ? 'Cards tab' : 'Home');
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -200 * u, bottom: -200 * u, backgroundColor: '#050604c4' }} />
      {/* Top strip: the counters, and settings as a plain gold gear. */}
      <View style={{ position: 'absolute', left: 16 * u, top: 12 * u, flexDirection: 'row', gap: 12 * u }}>
        <Counter icon={COIN} text={short(coins)} label={`${coins} coins`} />
        {CRYSTALS_ON ? <Counter icon={require('../../../assets/rewards/crystal.webp')} text={short(crystals)} label={`${crystals} crystals`} /> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Settings" testID="settings" onPress={p.onSettings} hitSlop={12 * u} style={({ pressed }) => ({ position: 'absolute', right: 16 * u, top: 12 * u, width: 72 * u, height: 72 * u, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
        <Image source={GEAR} resizeMode="contain" fadeDuration={0} style={{ width: 72 * u, height: 72 * u }} />
      </Pressable>
      {tab === 'home' ? <Play {...p} bottom={nav.height} /> : <CardsHub onCards={p.onCards} onDecks={p.onDecks} onTeam={p.onTeam} bottom={nav.height} />}
      <NavBar tab={tab} onTab={(t) => { playSfx('ui_confirm'); setTab(t); }} onShop={p.onShop} onPacks={p.onPacks} onOnline={p.onOnline} />
    </View>
  );
}

/** The home tab: name, pass, the mode to swipe and FIGHT. */
function Play({ bottom, ...p }: HomeProps & { bottom: number }) {
  const { u, w, h } = useStage();
  const stage = useStage();
  const [at, setAt] = useState(lastMode);
  const [lawn, setLawn] = useState(false);
  const fightY = h - bottom - 40 - 168, gemsY = fightY - 52, noteY = gemsY - 56, nameY = noteY - 84, top = p.lesson === undefined && !p.onTools ? 216 : 316;
  const size = Math.max(240, Math.min(600, nameY - top - 24)), step = size + 16, picY = top + (nameY - top - size) / 2;
  // The swipe: `pos` is the mode in the middle, and may sit between two while a finger drags.
  const pos = useRef(new Animated.Value(lastMode)).current, from = useRef(lastMode), now = useRef(lastMode);
  const go = (n: number) => {
    n = Math.max(0, Math.min(MODES.length - 1, n));
    if (n !== now.current) playSfx('card_select');
    now.current = n; lastMode = n; setAt(n);
    Animated.spring(pos, { toValue: n, useNativeDriver: false, speed: 18, bounciness: 4 }).start();
  };
  // One responder for the whole life of the screen: making a new one while a finger is down would drop the swipe.
  const live = useRef({ stage, step, go }); live.current = { stage, step, go };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => { const d = dragOf(live.current.stage, g); return Math.abs(d.x) > 6 && Math.abs(d.x) > Math.abs(d.y); },
    onMoveShouldSetPanResponderCapture: (_, g) => { const d = dragOf(live.current.stage, g); return Math.abs(d.x) > 12 && Math.abs(d.x) > Math.abs(d.y) * 1.5; },
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { pos.stopAnimation(); from.current = now.current; },
    onPanResponderMove: (_, g) => { let v = from.current - dragOf(live.current.stage, g).x / live.current.step; if (v < 0) v *= 0.35; if (v > MODES.length - 1) v = MODES.length - 1 + (v - MODES.length + 1) * 0.35; pos.setValue(v); },
    // A short quick flick counts too, so a slow phone does not swallow the swipe.
    onPanResponderRelease: (_, g) => { const { stage: st, step: sp } = live.current, d = dragOf(st, g).x / sp, v = dragOf(st, { dx: g.vx, dy: g.vy }).x * st.u; live.current.go(from.current + (d < -0.15 || v < -0.35 ? 1 : d > 0.15 || v > 0.35 ? -1 : 0)); },
    onPanResponderTerminate: () => live.current.go(from.current),
  })).current;
  const mode = MODES[at];
  const fight = () => {
    if (mode.soon) return;
    if (mode.id === 'arena') p.onDuel(); else if (mode.id === 'map') p.onKingdoms(); else if (mode.id === 'zombie') p.onPlay('zombie'); else if (mode.id === 'team') p.onClash(); else { playSfx('ui_open'); setLawn(true); }
  };
  const art = MODE_ART[mode.id], word = art.word ? { image: art.word, ratio: art.ratio } : WORDS['zombie-mode'];
  const wordH = word ? Math.min(72, 440 / word.ratio) : 0;
  const nameW = 320, nameSize = Math.min(SIZE.button, nameW / Math.max(1.5, widthOf(p.name)));
  return (
    <>
      {/* The player's name on the dark strip, no frame: tap to change it. */}
      <Pressable accessibilityRole="button" accessibilityLabel={`${p.name}. Change your name`} testID="name" onPress={p.onName} style={{ position: 'absolute', left: 24 * u, top: 100 * u, width: nameW * u, height: 100 * u, justifyContent: 'center' }}>
        <View {...({ dataSet: { word: '1' } } as object)} style={{ alignSelf: 'flex-start' }}><T size={nameSize} fit lines={1} color={CREAM} shade>{p.name}</T></View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={p.onPass ? 'Kingdom Pass' : 'Kingdom Pass, coming soon'} testID="pass" disabled={!p.onPass} onPress={p.onPass} style={({ pressed }) => ({ position: 'absolute', right: 16 * u, top: 100 * u, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
        <Plate w={336} h={100} color="purple">
          <Image source={PASS_ICON} resizeMode="contain" fadeDuration={0} style={{ width: 116 * u, height: 62 * u, marginRight: 8 * u }} />
          <View style={{ alignItems: 'center' }}>
            <PlateWord text="Kingdom Pass" w={336} h={100} most={SIZE.normal} taken={124} />
            {p.onPass ? null : <T size={SIZE.small * 0.8} fit lines={1} color={GOLD_WORD} shade>Soon</T>}
          </View>
        </Plate>
      </Pressable>
      {p.lesson === undefined ? null : <PlainButton label={`Training ${p.lesson + 1}/3`} testID="lesson" onPress={p.onLesson} w={304} h={84} most={SIZE.normal} style={{ position: 'absolute', left: 16 * u, top: 216 * u }} />}
      {p.onTools ? <PlainButton label="Test tools" testID="tools" onPress={p.onTools} w={304} h={84} color="blue" most={SIZE.normal} style={{ position: 'absolute', right: 16 * u, top: 216 * u }} /> : null}

      {/* The modes: one picture in the middle, the next one peeking in at the edge. */}
      <View style={{ position: 'absolute', left: 0, top: picY * u, width: w * u, height: size * u, overflow: 'hidden' }}>
        {MODES.map((m, i) => {
          const x = pos.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [step * u, 0, -step * u] });
          const scale = pos.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [0.88, 1, 0.88], extrapolate: 'clamp' });
          const dim = pos.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [0.5, 0, 0.5], extrapolate: 'clamp' });
          const inset = 20;
          return (
            <Animated.View key={m.id} accessibilityLabel={m.name} style={{ position: 'absolute', left: ((w - size) / 2) * u, top: 0, width: size * u, height: size * u, transform: [{ translateX: x }, { scale }] }}>
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}><Plate w={size} h={size} edge="panel" /></View>
              <Image source={MODE_ART[m.id].picture} resizeMode="cover" fadeDuration={0} style={{ position: 'absolute', left: inset * u, top: inset * u, width: (size - 2 * inset) * u, height: (size - 2 * inset) * u, opacity: m.soon ? 0.35 : 1 }} />
              {m.soon ? (
                <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 16 * u }}>
                  <Image source={SKIN.lock} resizeMode="contain" fadeDuration={0} style={{ width: size * 0.26 * u, height: size * 0.34 * u }} />
                  <T size={SIZE.title * 0.8} color={GOLD_WORD} shade>Coming soon</T>
                </View>
              ) : null}
              <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: '#000', opacity: dim }} />
            </Animated.View>
          );
        })}
      </View>

      {/* The mode's name in the logo's letters, with plain gold arrows for those who don't swipe. */}
      <View style={{ position: 'absolute', left: 0, top: nameY * u, width: w * u, height: 76 * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 * u }}>
        <View style={{ width: 72 * u }} />
        {word ? <Image source={word.image} accessibilityLabel={mode.name} resizeMode="contain" fadeDuration={0} style={{ width: wordH * word.ratio * u, height: wordH * u }} /> : <T size={SIZE.title} color={GOLD_WORD} shade>{mode.name.toUpperCase()}</T>}
        <View style={{ width: 72 * u }} />
      </View>
      <View style={{ position: 'absolute', left: 0, top: noteY * u, width: w * u, height: 44 * u, alignItems: 'center', justifyContent: 'center' }}>
        <T size={Math.min(SIZE.normal, (w - 40) / widthOf(mode.note))} fit lines={1} color={CREAM} shade>{mode.note}</T>
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: gemsY * u, width: w * u, height: 28 * u, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20 * u }}>
        {MODES.map((m, i) => <View key={m.id} style={{ width: 22 * u, height: 22 * u, transform: [{ rotate: '45deg' }], borderWidth: 3 * u, borderColor: i === at ? GOLD_WORD : '#8a6a22', backgroundColor: i === at ? '#2fc24a' : '#1a1c16' }} />)}
      </View>

      {/* Swipe anywhere from the picture down to the gems. The browser must not drag the picture or scroll instead. */}
      <View {...pan.panHandlers} style={[{ position: 'absolute', left: 0, top: picY * u, width: w * u, height: (fightY - 12 - picY) * u }, { userSelect: 'none', touchAction: 'pan-y' } as object]} />
      <View style={{ position: 'absolute', left: 20 * u, top: nameY * u }}><Arrow back onPress={() => go(at - 1)} off={at === 0} /></View>
      <View style={{ position: 'absolute', left: (w - 20 - 72) * u, top: nameY * u }}><Arrow onPress={() => go(at + 1)} off={at === MODES.length - 1} /></View>

      <MainButton label="Fight" testID={FIGHT_ID[mode.id]} onPress={fight} disabled={mode.soon} w={560} h={168} style={{ position: 'absolute', left: ((w - 560) / 2) * u, top: fightY * u }}>
        {WORDS.fight ? <Image source={WORDS.fight.image} resizeMode="contain" fadeDuration={0} style={{ height: 96 * u, width: 96 * WORDS.fight.ratio * u }} /> : undefined}
      </MainButton>

      {lawn ? (
        <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Pressable accessibilityLabel="Close" onPress={() => { playSfx('ui_close'); setLawn(false); }} style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -200 * u, bottom: -200 * u, backgroundColor: '#000c' }} />
          <Plate w={640} h={620} edge="panel" row={false}>
            <T size={SIZE.title} color={GOLD_WORD} shade>Lawn wars</T>
            <View style={{ gap: 14 * u, marginTop: 18 * u, alignItems: 'center' }}>
              <PlainButton label="Campaign" testID="campaign" onPress={() => { setLawn(false); p.onCampaign(); }} w={520} h={100} />
              <PlainButton label="Battle: 12 waves" testID="battle" onPress={() => { setLawn(false); p.onPlay('campaign'); }} w={520} h={100} color="blue" />
              <PlainButton label="Infinite war" testID="infinite" onPress={() => { setLawn(false); p.onPlay('infinite'); }} w={520} h={100} color="blue" />
              <PlainButton label="Close" onPress={() => { playSfx('ui_close'); setLawn(false); }} w={280} h={84} color="crimson" most={SIZE.normal} />
            </View>
          </Plate>
        </View>
      ) : null}
    </>
  );
}

function Arrow({ back, onPress, off }: { back?: boolean; onPress: () => void; off: boolean }) {
  const { u } = useStage();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={back ? 'Mode before' : 'Next mode'} disabled={off} onPress={onPress} hitSlop={16 * u} style={{ width: 72 * u, height: 76 * u, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.3 : 1 }}>
      <Image source={ARROW} resizeMode="contain" fadeDuration={0} style={{ width: 50 * u, height: 60 * u, transform: [{ scaleX: back ? -1 : 1 }] }} />
    </Pressable>
  );
}

const TABS = ['shop', 'cards', 'home', 'packs', 'friends'] as const;
const NAV_ID = { shop: 'shop', cards: 'nav-cards', home: 'nav-home', packs: 'packs', friends: 'online' };
const TAB_NAME = { shop: 'Shop', cards: 'Cards', home: 'Home', packs: 'Packs', friends: 'Friends' };

/** The bottom bar: five painted arches that never move. Home and Cards stay here; the others open their screens. */
function NavBar({ tab, onTab, onShop, onPacks, onOnline }: { tab: Tab; onTab: (t: Tab) => void; onShop: () => void; onPacks: () => void; onOnline: () => void }) {
  const { u, w, h } = useStage();
  const n = navOf(w), top = h - n.height, chosen = TABS.indexOf(tab);
  const moving = useQuality() !== 'low', light = useSweep(moving, 1500, 1700);
  const press = (t: (typeof TABS)[number]) => (t === 'shop' ? onShop() : t === 'packs' ? onPacks() : t === 'friends' ? onOnline() : onTab(t));
  return (
    <View style={{ position: 'absolute', left: 0, top: top * u, width: w * u, height: n.height * u, overflow: 'hidden' }}>
      <Image source={NAV_BAR} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: 0, top: (n.height - n.shown) * u, width: w * u, height: n.barH * u }} />
      <Image source={NAV_CHOSEN} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: (chosen * n.tab + n.tab / 2 - n.chosenW / 2) * u, top: (n.height - n.chosenH) * u, width: n.chosenW * u, height: n.chosenH * u }} />
      {/* The chosen tab's cracks breathe with light; on low graphics they only glow faintly. */}
      <Animated.Image source={GLOW_CHOSEN} resizeMode="stretch" fadeDuration={0} style={{ position: 'absolute', left: (chosen * n.tab + n.tab / 2 - n.chosenW / 2) * u, top: (n.height - n.chosenH) * u, width: n.chosenW * u, height: n.chosenH * u, opacity: moving ? light.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.35, 1, 0.35] }) : 0.4 }} />
      {TABS.map((t, i) => {
        const on = i === chosen, icon = NAV_ICON[t], boxH = on ? 84 : 76, ih = Math.min(boxH, 96 / icon.ratio), iw = ih * icon.ratio;
        return (
          <Pressable key={t} testID={NAV_ID[t]} accessibilityRole="tab" accessibilityLabel={TAB_NAME[t]} accessibilityState={{ selected: on }} onPress={() => press(t)}
            style={{ position: 'absolute', left: i * n.tab * u, top: 0, width: n.tab * u, height: n.height * u, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: (on ? 12 : 28) * u }}>
            <View style={{ height: boxH * u, justifyContent: 'center' }}><Image source={icon.image} resizeMode="contain" fadeDuration={0} style={{ width: iw * u, height: ih * u }} /></View>
            {on ? <View {...({ dataSet: { word: '1' } } as object)}><T size={SIZE.small} fit lines={1} color={GOLD_WORD} shade>{TAB_NAME[t]}</T></View> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const RANK = ['UR', 'SSR', 'SR', 'R', 'N'];
type Part = 'collection' | 'decks' | 'team';
let lastPart: Part = 'collection';

/** The Cards tab: the collection, the decks and the team, each a tap away from its full screen. */
function CardsHub({ onCards, onDecks, onTeam, bottom }: { onCards: () => void; onDecks: () => void; onTeam: () => void; bottom: number }) {
  const { u, w, h } = useStage();
  const { decks, deck, guard } = useSave();
  const [part, setPartNow] = useState<Part>(lastPart);
  const setPart = (x: Part) => { playSfx('ui_confirm'); lastPart = x; setPartNow(x); };
  const bodyY = 280, bodyH = h - bottom - bodyY - 12;
  const title = WORDS.cards;
  const best = useMemo(() => CARDS.filter((c) => c.stage === 1).sort((a, b) => RANK.indexOf(a.rarity) - RANK.indexOf(b.rarity)), []);
  const cardW = 316, cardH = cardW / CARD_RATIO, rows = Math.max(1, Math.floor((bodyH - 110) / (cardH + 12)));
  const deckH = 236, shownDecks = decks.slice(0, Math.max(1, Math.floor((bodyH - 170) / (deckH + 12))));
  return (
    <>
      <View style={{ position: 'absolute', left: 0, top: 100 * u, width: w * u, height: 84 * u, alignItems: 'center', justifyContent: 'center' }}>
        {title ? <Image source={title.image} accessibilityLabel="Cards" resizeMode="contain" fadeDuration={0} style={{ height: 72 * u, width: 72 * title.ratio * u }} /> : <T size={SIZE.title} color={GOLD_WORD} shade>CARDS</T>}
      </View>
      <View accessibilityRole="tablist" style={{ position: 'absolute', left: 0, top: 188 * u, width: w * u, flexDirection: 'row', justifyContent: 'center', gap: 8 * u }}>
        <QuietTab label="Collection" testID="part-collection" chosen={part === 'collection'} onPress={() => setPart('collection')} w={224} />
        <QuietTab label="Decks" testID="part-decks" chosen={part === 'decks'} onPress={() => setPart('decks')} w={224} />
        <QuietTab label="Team" testID="part-team" chosen={part === 'team'} onPress={() => setPart('team')} w={224} />
      </View>
      <View style={{ position: 'absolute', left: 0, top: bodyY * u, width: w * u, height: bodyH * u, alignItems: 'center', gap: 12 * u }}>
        {part === 'collection' ? (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel="Open the collection" onPress={onCards} style={{ flexDirection: 'row', flexWrap: 'wrap', width: (cardW * 2 + 24) * u, columnGap: 24 * u, rowGap: 12 * u }}>
              {best.slice(0, rows * 2).map((c) => (
                <View key={`${c.kind}-${c.id}`} style={{ width: cardW * u, height: cardH * u }}>
                  <Image source={c.image} accessibilityLabel={c.name} resizeMode="contain" fadeDuration={0} style={{ width: cardW * u, height: cardH * u }} />
                  {/* One name a card, on a plate over the small painted one. */}
                  <View pointerEvents="none" style={{ position: 'absolute', left: 18 * u, top: (cardH * 0.885 - 30) * u }}><Plate w={cardW - 36} h={60} edge="thin"><PlateWord text={c.name} w={cardW - 36} h={60} most={SIZE.normal} edge="thin" /></Plate></View>
                </View>
              ))}
            </Pressable>
            <PlainButton label={`All ${CARDS.length} cards`} testID="all-cards" onPress={onCards} w={400} color="blue" />
          </>
        ) : part === 'decks' ? (
          <>
            {shownDecks.map((d, i) => {
              const ids = d.creatures.filter((id) => id && BUGS[id as BugId]) as BugId[];
              return (
                <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Deck ${d.name}`} onPress={onDecks}>
                  <Plate w={688} h={deckH} edge="panel" row={false}>
                    <View style={{ alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 56 * u }}>
                      <View {...({ dataSet: { word: '1' } } as object)}><T size={Math.min(SIZE.button, 440 / Math.max(1.5, widthOf(d.name)))} fit lines={1} color={GOLD_WORD} shade>{d.name}</T></View>
                      {i === deck ? <T size={SIZE.small} fit lines={1} color={GOOD} shade>In use</T> : null}
                    </View>
                    <View style={{ alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 112 * u }}>
                      {ids.length ? ids.map((id, j) => <Image key={j} source={artOf(id, 1).still} accessibilityLabel={BUGS[id].name} resizeMode="contain" fadeDuration={0} style={{ width: 96 * u, height: 96 * u }} />) : <T size={SIZE.normal} color={CREAM} shade>Empty. Tap to build</T>}
                    </View>
                  </Plate>
                </Pressable>
              );
            })}
            <View style={{ flexDirection: 'row', gap: 24 * u }}>
              <PlainButton label="Edit decks" testID="edit-decks" onPress={onDecks} w={320} color="blue" />
              <PlainButton label="AutoDeck" testID="auto-deck" onPress={onDecks} w={320} />
            </View>
            <T size={SIZE.small} color={CREAM} shade>AutoDeck builds your strongest deck for you</T>
          </>
        ) : (
          <>
            <T size={SIZE.normal} color={CREAM} shade>Your Guardians and lawn team</T>
            <Pressable accessibilityRole="button" accessibilityLabel="Change your team" onPress={onTeam} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', width: 696 * u, gap: 12 * u }}>
              {guard.map((id) => (
                <Plate key={id} w={220} h={250} edge="panel" row={false}>
                  <Image source={GUARDIAN_ART[id].still} accessibilityLabel={GUARDIANS[id].name} resizeMode="contain" fadeDuration={0} style={{ width: 150 * u, height: 150 * u }} />
                  <View {...({ dataSet: { word: '1' } } as object)}><T size={Math.min(SIZE.small, 170 / Math.max(1.5, widthOf(GUARDIANS[id].name)))} fit lines={1} color={CREAM} shade>{GUARDIANS[id].name}</T></View>
                </Plate>
              ))}
            </Pressable>
            <PlainButton label="Change team" testID="change-team" onPress={onTeam} w={400} />
          </>
        )}
      </View>
    </>
  );
}
