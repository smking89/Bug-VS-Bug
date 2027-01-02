// Deck building for the arena duel: six creatures, a Royal, an Apex and three power-ups, saved with the game.
// Tap a slot, then a card to put it there; tap a card with no slot chosen and it takes the first empty one.
// Hold a card to read it. The rules are in game/decks.ts; the duel takes chosenDeck() from save.ts.
import { memo, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, FlatList, Image, type ImageSourcePropType, Platform, Pressable, View } from 'react-native';
import { type CardArt, CARDS, POWER_ICON, SKIN } from '../../art';
import { playQuiet, playSfx } from '../../audio/sfx';
import { GUARDIANS, type GuardianId, type PowerId, UNITS, type UnitId } from '../../game/data';
import { autoDeck, type Deck, DECK_POWERS, deckFrom, deckNotes, deckPower, deckReady, firstEmpty, groupFor, GROUPS_SHOWN, inSlot, put, regrows, RETURNS, ROYAL_IDS, ROYALS, type Slot, STARTER_DECKS } from '../../game/decks';
import { useOnline } from '../../online/account';
import { autoDeckInto, pickDeck, setDeck, undoAutoDeck, useSave } from '../../save';
import { TEST_TOOLS } from '../../testing';
import { useThings } from '../../testkit';
import { useBack } from '../back';
import { Button, CardName, fitSize, GOLD, Head, headOf, SHAPE, Skin, STEEL, T } from '../kit';
import { CARD_RATIO } from '../LivingCard';
import { useStage } from '../stage';

const ART = {
  slot: { creature: require('../../../assets/decks/slot-creature.webp'), royal: require('../../../assets/decks/slot-royal.webp'), apex: require('../../../assets/decks/slot-apex.webp') },
  regrow: require('../../../assets/decks/regrow.webp'),
  power: { 'grave-call': require('../../../assets/decks/pu-grave-call.webp'), 'last-stand': require('../../../assets/decks/pu-last-stand.webp') } as Record<string, ImageSourcePropType>,
  royal: { 'royal-ant': require('../../../assets/decks/royal-ant.webp'), 'royal-bee': require('../../../assets/decks/royal-bee.webp'), 'royal-beetle': require('../../../assets/decks/royal-beetle.webp'), 'royal-spider': require('../../../assets/decks/royal-spider.webp') } as Record<string, ImageSourcePropType>,
};
const RANK = ['UR', 'SSR', 'SR', 'R', 'N'];
type Kind = Slot['kind'];
/** Anything that can go in a deck, ready to draw. */
interface Entry { id: string; kind: Kind; name: string; image: ImageSourcePropType; rarity?: string; says: string; /** A square icon instead of a card. */ icon?: boolean }

const first = (id: string, kinds: CardArt['kind'][]) => CARDS.find((c) => c.id === id && c.stage === 1 && kinds.includes(c.kind));
const ENTRIES: Record<Kind, Entry[]> = {
  creature: CARDS.filter((c) => c.stage === 1 && c.kind !== 'hybrid' && c.kind !== 'guardian' && Object.hasOwn(UNITS, c.id))
    .sort((a, b) => RANK.indexOf(a.rarity) - RANK.indexOf(b.rarity))
    .map((c) => ({ id: c.id, kind: 'creature' as const, name: c.name, image: c.image, rarity: c.rarity, says: `${UNITS[c.id as UnitId].role}. ${UNITS[c.id as UnitId].blurb}` })),
  royal: ROYAL_IDS.map((id) => ({ id, kind: 'royal' as const, name: ROYALS[id].name, image: ART.royal[id], says: ROYALS[id].blurb })),
  apex: (Object.keys(GUARDIANS) as GuardianId[]).flatMap((id) => { const c = first(id, ['guardian']); return c ? [{ id, kind: 'apex' as const, name: c.name, image: c.image, rarity: c.rarity, says: GUARDIANS[id].blurb }] : []; }),
  powerup: DECK_POWERS.map((id) => ({ id, kind: 'powerup' as const, name: deckPower(id)!.name, image: ART.power[id] ?? POWER_ICON[id as PowerId][0], says: deckPower(id)!.blurb, icon: true })),
};
const entryOf = (kind: Kind, id: string) => ENTRIES[kind].find((e) => e.id === id);
const TABS: [Kind, string][] = [['creature', 'Creatures'], ['royal', 'Royals'], ['apex', 'Apex'], ['powerup', 'Power-ups']];
const same = (a: Slot | null, b: Slot) => !!a && a.kind === b.kind && a.i === b.i;

export function DeckScreen({ onBack }: { onBack: () => void }) {
  const stage = useStage(), { u, w, h, up } = stage;
  const { decks, deck: chosen, deckBefore } = useSave();
  const online = useOnline(), things = useThings();
  /** Counts the AutoDecks, so each one deals its cards in. */
  const [dealt, setDealt] = useState(0);
  const [said, setSaid] = useState('');
  const [at, setAt] = useState(chosen);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [kind, setKind] = useState<Kind>('creature');
  const [open, setOpen] = useState<Entry | null>(null);
  const [starters, setStarters] = useState(false);
  useBack(onBack);
  const deck = decks[at] ?? decks[0];
  const change = useCallback((next: Deck) => { setSaid(''); setDeck(at, next); }, [at]);

  // The deck takes the left side when the phone is held wide, the top when upright.
  const deckW = up ? w : Math.min(780, w * 0.48), pad = 12;
  // Two rows of four: six creatures, then the Royal and the Apex. Large enough to read a name on a phone.
  const cardW = Math.min(170, (deckW - pad * 2 - 3 * 8) / 4, up ? 999 : ((h - headOf(stage) - 270) / 2) * CARD_RATIO), cardH = cardW / CARD_RATIO, powerW = 116;
  const listW = up ? w : w - deckW, cols = Math.max(3, Math.floor((listW - 20) / 230)), cellW = (listW - 20) / cols;
  const deckH = 56 + (cardH + 10) * 2 + powerW + 12 + 72, listH = up ? h - headOf(stage) - deckH - 74 : h - headOf(stage) - 74;

  const tapSlot = (s: Slot) => {
    playSfx('ui_tap');
    setSlot(same(slot, s) ? null : s);
    setKind(s.kind);
  };
  const tapCard = useCallback((e: Entry) => {
    const into: Slot | null = slot && slot.kind === e.kind ? slot : e.kind === 'royal' || e.kind === 'apex' ? { kind: e.kind, i: 0 } : (() => { const i = firstEmpty(deck, e.kind); return i < 0 ? null : { kind: e.kind, i }; })();
    if (!into) { playSfx('ui_error'); return; }
    playSfx('card_select');
    change(put(deck, into, e.id));
    // On to the next empty slot of the same kind, so a deck fills with one tap a card.
    const next = put(deck, into, e.id), i = e.kind === 'creature' || e.kind === 'powerup' ? firstEmpty(next, e.kind) : -1;
    setSlot(slot && i >= 0 ? { kind: e.kind, i } : null);
  }, [slot, deck, change]);
  const auto = () => {
    // Every card the player has: the account's, and on koba's own builds the test cards.
    const ids = new Set([...online.cards, ...(TEST_TOOLS ? things.cards : [])].map((c) => c.creature));
    const mine = ENTRIES.creature.filter((e) => ids.has(e.id)), guards = ENTRIES.apex.filter((e) => ids.has(e.id));
    // Until cards limit what a player may use, someone without any still gets a deck, from every creature.
    const all = !mine.length, from = all ? ENTRIES.creature : mine;
    const rarity = (id: string) => entryOf('creature', id)?.rarity ?? entryOf('apex', id)?.rarity ?? 'N';
    const next = autoDeck({ creatures: from.map((e) => e.id), apex: (guards.length ? guards : all ? ENTRIES.apex : []).map((e) => e.id), rarity }, deck);
    autoDeckInto(at, next);
    playSfx('powerup_earned');
    setSlot(null); setDealt((n) => n + 1);
    setSaid(all ? 'You have no cards yet, so AutoDeck chose from every creature.' : mine.length < 6 ? `You own ${mine.length} creature${mine.length > 1 ? 's' : ''}. Open packs to fill the rest.` : !guards.length ? 'You own no Apex yet, so that slot stays empty.' : '');
  };
  const undo = () => { playSfx('ui_back'); undoAutoDeck(); setSlot(null); setSaid(''); };
  const canUndo = deckBefore?.i === at;
  const remove = () => { if (!slot) return; playSfx('ui_back'); change(put(deck, slot, '')); };
  const inDeck = useMemo(() => new Set([...deck.creatures, deck.royal, deck.apex, ...deck.powerups].filter(Boolean)), [deck]);
  const notes = deckNotes(deck), held = slot ? inSlot(deck, slot) : '';

  const order = (s: Slot) => (s.kind === 'creature' ? s.i : s.kind === 'royal' ? 6 : s.kind === 'apex' ? 7 : 8 + s.i);
  const slotView = (s: Slot, size: number) => {
    const id = inSlot(deck, s), e = id ? entryOf(s.kind, id) : undefined, on = same(slot, s), tall = s.kind === 'powerup' ? size : size / CARD_RATIO;
    const label = s.kind === 'creature' ? `Creature slot ${s.i + 1}` : s.kind === 'powerup' ? `Power-up slot ${s.i + 1}` : s.kind === 'royal' ? 'Royal slot' : 'Apex slot';
    return (
      <Pressable key={`${s.kind}${s.i}`} testID={`slot-${s.kind}-${s.i}`} accessibilityRole="button" accessibilityLabel={`${label}, ${e ? e.name : 'empty'}`} onPress={() => tapSlot(s)} onLongPress={e ? () => setOpen(e) : undefined}
        style={{ width: size * u, height: tall * u, opacity: slot && !on ? 0.5 : 1, transform: [{ scale: on ? 1.1 : 1 }, { translateY: on ? -4 * u : 0 }] }}>
        {e ? <Deal run={dealt} n={order(s)} from={tall * u}><Face e={e} w={size * u} />{e.icon ? null : <CardName name={e.name} w={size * u} />}</Deal> : s.kind === 'powerup'
          ? <Skin art={SKIN['team-slot-empty']}><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><T size={26} color={STEEL} bold={false}>Empty</T></View></Skin>
          : <View style={{ flex: 1 }}>
              <Image source={ART.slot[s.kind]} resizeMode="stretch" fadeDuration={0} style={{ width: '100%', height: '100%', opacity: 0.8 }} />
              <View style={{ position: 'absolute', left: 0, right: 0, top: '42%', alignItems: 'center' }}><T size={26} color={STEEL} bold={false}>{s.kind === 'creature' ? 'Empty' : s.kind === 'royal' ? 'Royal' : 'Apex'}</T></View>
            </View>}
      </Pressable>
    );
  };

  const deckView = (
    <View style={{ width: deckW * u, height: deckH * u, paddingHorizontal: pad * u }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 56 * u }}>
        <T size={36} color={GOLD} shade lines={1}>{deck.name.toUpperCase()}</T>
        <T size={28} bold={false} color={deckReady(deck) ? '#9fe08a' : STEEL}>{deckReady(deck) ? 'Ready for a duel' : 'Not ready yet'}</T>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 * u, height: (cardH + 10) * u }}>{[0, 1, 2, 3].map((i) => slotView({ kind: 'creature', i }, cardW))}</View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 * u, height: (cardH + 10) * u }}>
        {[4, 5].map((i) => slotView({ kind: 'creature', i }, cardW))}
        {slotView({ kind: 'royal', i: 0 }, cardW)}
        {slotView({ kind: 'apex', i: 0 }, cardW)}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * u, height: (powerW + 12) * u }}>
        {deck.powerups.map((_, i) => slotView({ kind: 'powerup', i }, powerW))}
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' }}>
          {held ? <Button testID="deck-remove" label="Remove" onPress={remove} w={150} art={SKIN['btn-wide-red']} /> : canUndo ? <Button testID="deck-undo" label="Undo" onPress={undo} w={150} art={SKIN['btn-wide-blue']} /> : null}
          <Button testID="deck-auto" label="AutoDeck" onPress={auto} w={Math.min(230, deckW - pad * 2 - powerW * 3 - 24 - 150)} />
        </View>
      </View>
      <View style={{ height: 72 * u, justifyContent: 'center' }}>
        <T size={28} bold={false} lines={2} color={said ? GOLD : notes.length ? '#ffcf8a' : '#9fe08a'}>{said || (notes.length ? notes.join('  ·  ') : 'A sound deck: shield, shooter, healer and something that comes back.')}</T>
      </View>
    </View>
  );

  const listView = (
    <View style={{ width: listW * u }}>
      <View style={{ flexDirection: 'row', justifyContent: 'center', height: 74 * u, alignItems: 'center' }}>
        {TABS.map(([id, label]) => (
          <Button key={id} testID={`kind-${id}`} label={label} onPress={() => { playSfx('ui_tab'); setKind(id); if (slot && slot.kind !== id) setSlot(null); }} w={Math.min(190, (listW - 12) / 4)} art={SKIN[kind === id ? 'btn-wide-green' : 'btn-wide-blue']} style={{ opacity: kind === id ? 1 : 0.75 }} />
        ))}
      </View>
      <FlatList
        key={`${kind}${cols}`}
        data={ENTRIES[kind]}
        numColumns={cols}
        keyExtractor={(e) => e.id}
        initialNumToRender={cols * 3}
        windowSize={5}
        showsVerticalScrollIndicator={false}
        style={{ height: listH * u, flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: 10 * u, paddingBottom: 30 * u }}
        extraData={inDeck}
        renderItem={({ item }) => <Cell e={item} w={cellW * u} used={inDeck.has(item.id)} onPress={tapCard} onHold={setOpen} />}
      />
    </View>
  );

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', left: -600 * u, right: -600 * u, top: -200 * u, bottom: -200 * u, backgroundColor: '#050604c8' }} />
      <Head
        left={<Button label="Back" onPress={onBack} w={up ? 170 : 200} art={SKIN['btn-wide-red']} />}
        tabs={decks.map((d, i) => (
          <Button key={i} testID={`deck-${i}`} label={d.name} onPress={() => { playSfx('ui_tab'); setAt(i); setSlot(null); }} w={Math.min(190, ((up ? w : w - 640) - 8) / decks.length)} art={SKIN[at === i ? 'btn-wide-green' : 'btn-wide-blue']} style={{ opacity: at === i ? 1 : 0.75 }} />
        ))}
        right={<View style={{ flexDirection: 'row' }}>
          <Button testID="deck-starters" label="Starters" onPress={() => { playSfx('ui_open'); setStarters(true); }} w={up ? 170 : 190} art={SKIN['btn-wide-blue']} />
          <Button testID="deck-use" label={chosen === at ? 'In use' : 'Use'} disabled={chosen === at} onPress={() => { playSfx('ui_confirm'); pickDeck(at); }} w={up ? 150 : 170} style={{ opacity: chosen === at ? 0.7 : 1 }} />
        </View>}
      />
      <View style={{ flexDirection: up ? 'column' : 'row' }}>{deckView}{listView}</View>
      {open ? <Detail e={open} onClose={() => { playSfx('ui_close'); setOpen(null); }} /> : null}
      {starters ? <Starters onClose={() => { playSfx('ui_close'); setStarters(false); }} onPick={(i) => { playSfx('ui_confirm'); change({ ...deckFrom(STARTER_DECKS[i], deck.name), formation: deck.formation }); setSlot(null); setStarters(false); }} /> : null}
    </View>
  );
}

/** AutoDeck's cards are dealt: each drops into its slot a moment after the one before, with a tap of sound. */
function Deal({ run, n, from, children }: { run: number; n: number; from: number; children: ReactNode }) {
  const [a] = useState(() => new Animated.Value(1)), seen = useRef(run);
  useEffect(() => {
    if (run === seen.current) return;
    seen.current = run;
    a.setValue(0);
    const move = Animated.timing(a, { toValue: 1, duration: 320, delay: n * 70, easing: Easing.out(Easing.back(1.6)), useNativeDriver: Platform.OS !== 'web' });
    const tick = setTimeout(() => playQuiet('card_select'), n * 70 + 200);
    move.start();
    return () => { clearTimeout(tick); move.stop(); a.setValue(1); };
  }, [run, n, a]);
  return (
    <Animated.View style={{ flex: 1, opacity: a.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-from * 1.2, 0] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [1.5, 1] }) }] }}>{children}</Animated.View>
  );
}

/** A card or power-up as it looks in a slot or in the list. `w` is in screen points. */
function Face({ e, w }: { e: Entry; w: number }) {
  const { u } = useStage();
  if (e.icon) return <Skin art={SKIN['team-slot']}><Image source={e.image} resizeMode="contain" fadeDuration={0} style={{ position: 'absolute', left: '12%', top: '12%', width: '76%', height: '76%' }} /></Skin>;
  const size = Math.max(w / u * 0.2, 20);
  return (
    <View style={{ width: w, height: w / CARD_RATIO }}>
      <Image source={e.image} accessibilityLabel={e.name} resizeMode="contain" fadeDuration={0} style={{ width: w, height: w / CARD_RATIO }} />
      {GROUPS_SHOWN && e.kind === 'creature' ? <View pointerEvents="none" style={{ position: 'absolute', right: w * 0.1, top: w / CARD_RATIO * 0.42 }}><T size={size} fit color={GOLD} shade>{`+${groupFor(e.id, e.rarity!)}`}</T></View> : null}
      {e.kind === 'creature' && regrows(e.id) ? <Image source={ART.regrow} accessibilityLabel="Comes back from the graveyard once" fadeDuration={0} style={{ position: 'absolute', left: w * 0.08, top: w / CARD_RATIO * 0.4, width: w * 0.24, height: w * 0.24 }} /> : null}
    </View>
  );
}

const Cell = memo(function Cell({ e, w, used, onPress, onHold }: { e: Entry; w: number; used: boolean; onPress: (e: Entry) => void; onHold: (e: Entry) => void }) {
  const { u } = useStage(), face = w * 0.92, wide = w / u;
  return (
    <Pressable testID={`pick-${e.id}`} accessibilityRole="button" accessibilityLabel={`${e.name}${e.rarity ? `, ${e.rarity}` : ''}${used ? ', in this deck' : ''}. Hold to read`} onPress={() => onPress(e)} onLongPress={() => onHold(e)} delayLongPress={350}
      style={({ pressed }) => ({ width: w, alignItems: 'center', paddingVertical: w * 0.03, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      <View style={{ width: face, height: e.icon ? face : face / CARD_RATIO, opacity: used ? 0.45 : 1 }}><Face e={e} w={face} />{e.icon ? null : <CardName name={e.name} w={face} />}</View>
      {e.icon ? <T size={fitSize(e.name, wide * 0.95, 30)} fit lines={1} shade>{e.name.toUpperCase()}</T> : null}
      {used ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: (e.icon ? face : face / CARD_RATIO) * 0.1, alignItems: 'center' }}><T size={30} color={GOLD} shade>IN DECK</T></View> : null}
    </Pressable>
  );
});

function Detail({ e, onClose }: { e: Entry; onClose: () => void }) {
  const { u, h, up } = useStage();
  useBack(onClose);
  const big = Math.min(560, up ? h - 780 : h - 60), lines = [e.says];
  if (e.kind === 'creature') { lines.unshift(!GROUPS_SHOWN ? 'One card puts a leader and its helpers on the board.' : groupFor(e.id, e.rarity!) > 1 ? `One card puts a leader and ${groupFor(e.id, e.rarity!) - 1} helper${groupFor(e.id, e.rarity!) > 2 ? 's' : ''} on the board.` : 'One card puts this creature on the board alone.'); if (regrows(e.id)) lines.push('Regrows: comes back from the graveyard once a match.'); }
  if (Object.hasOwn(RETURNS, e.id)) lines.push('Works on the graveyard.');
  return (
    <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: 'absolute', left: -400 * u, right: -400 * u, top: -400 * u, bottom: -400 * u, backgroundColor: '#050604e6', flexDirection: up ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: 16 * u }}>
      <View style={{ width: (e.icon ? 260 : big * CARD_RATIO) * u }}><Face e={e} w={(e.icon ? 260 : big * CARD_RATIO) * u} /></View>
      <View style={{ alignItems: 'center' }}>
        <View style={{ width: 680 * u, height: (680 / SHAPE.info) * u }}>
          <Skin art={SKIN['panel-info']}>
            <View style={{ flex: 1, paddingTop: 62 * u, paddingHorizontal: 50 * u, paddingBottom: 30 * u, justifyContent: 'center' }}>
              <T size={36} color={GOLD} shade lines={1}>{e.name.toUpperCase()}</T>
              {lines.map((l) => <T key={l} size={28} bold={false} lines={3}>{l}</T>)}
            </View>
          </Skin>
        </View>
        <Button label="Close" onPress={onClose} w={220} art={SKIN['btn-wide-red']} />
      </View>
    </Pressable>
  );
}

function Starters({ onPick, onClose }: { onPick: (i: number) => void; onClose: () => void }) {
  const { u, w, up } = useStage();
  useBack(onClose);
  const rowW = up ? w - 20 : 760, rowH = up ? rowW / 2.6 : rowW / 4.6, face = up ? 84 : 58;
  return (
    <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: 'absolute', left: -400 * u, right: -400 * u, top: -400 * u, bottom: -400 * u, backgroundColor: '#050604e6', alignItems: 'center', justifyContent: 'center', gap: 10 * u }}>
      <T size={38} color={GOLD} shade>STARTER DECKS</T>
      {up ? <T size={28} bold={false}>Pick one to fill this deck. You can change every card after.</T> : null}
      {STARTER_DECKS.map((s, i) => (
        <Pressable key={s.name} testID={`starter-${i}`} accessibilityRole="button" accessibilityLabel={`${s.name}. ${s.says}`} onPress={() => onPick(i)} style={({ pressed }) => ({ width: rowW * u, height: rowH * u, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
          <Skin art={SKIN['panel-info']}>
            <View style={{ flex: 1, flexDirection: up ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', paddingTop: rowH * (up ? 0.26 : 0.16) * u, paddingHorizontal: rowW * 0.07 * u, gap: (up ? 4 : 14) * u }}>
              <View style={up ? { alignItems: 'center' } : { flex: 1 }}>
                <T size={32} color={GOLD} shade lines={1}>{s.name.toUpperCase()}</T>
                <T size={26} bold={false} lines={up ? 1 : 2}>{s.says}</T>
              </View>
              <View style={{ flexDirection: 'row', gap: 3 * u }}>
                {[...s.creatures.map((id) => entryOf('creature', id)), entryOf('apex', s.apex)].map((e) => (e ? <Image key={e.id} source={e.image} resizeMode="contain" fadeDuration={0} style={{ width: face * u, height: (face / CARD_RATIO) * u }} /> : null))}
              </View>
            </View>
          </Skin>
        </Pressable>
      ))}
      <Button label="Close" onPress={onClose} w={220} art={SKIN['btn-wide-red']} />
    </Pressable>
  );
}
