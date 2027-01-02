// The pack opening screen: a sealed pack is torn open and its cards are turned over one by one, rarest last.
// It takes a finished list of cards and rolls nothing: the server fills real packs (open_pack), game/packs.ts the test packs.
//   <PackOpening size="booster" packs={opened.packs} onDone={...} />
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, PanResponder, ScrollView, View } from 'react-native';
import { SKIN } from '../../art';
import { playSfx } from '../../audio/sfx';
import { useBack } from '../back';
import { Button, GOLD, SILVER, STEEL, T } from '../kit';
import type { Pen } from '../pen';
import { dragOf, useStage } from '../stage';
import { BACK, BACKDROP, CROWN, EDGE } from './art';
import { type CanvasHandle, PackCanvas } from './PackCanvas';
import { CARD_RATIO, cardOf, GRAND_WORD, grandOf, MOST_AT_ONCE, Show } from './show';
import { FINISH_WORD, type OpenedPack, type PackCard, type PackSize, RANK } from './types';

export type { Finish, OpenedPack, PackCard, PackSize, Rarity } from './types';

export function PackOpening({ size, packs, onDone }: {
  /** Which sealed pack is torn. A box shows the best card of each of its packs. */
  size: PackSize;
  /** The opened packs, as the server's open_pack returns them, rarest card last. */
  packs: OpenedPack[];
  /** The player has seen everything and closed the summary. */
  onDone: () => void;
}) {
  const stage = useStage();
  const { u } = stage, w = stage.w * u, h = stage.h * u;
  const [phase, setPhase] = useState<Show['phase']>('play');
  const handle = useRef<CanvasHandle>(null);
  // Laid out once, for the screen as it is now; a window that changes later is fitted by the show itself.
  const [show] = useState(() => { const s: Show = new Show(size, packs, w, h, 190 * u, () => setPhase(s.phase)); return s; });
  const paint = useMemo(() => (pen: Pen) => show.paint(pen, w, h), [show, w, h]);

  useEffect(() => {
    let raf = 0, last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = now - last;
      last = now;
      if (show.still) return;
      show.tick(dt);
      handle.current?.draw();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [show]);

  const skip = () => { playSfx('ui_confirm'); show.skipAll(); };
  useBack(phase === 'summary' ? onDone : skip);

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => show.drag(dragOf(stage, g).x * stage.u),
    onPanResponderRelease: () => show.release(),
    onPanResponderTerminate: () => show.release(),
  }), [show, stage]);

  // The painted backdrop covers the screen past the stage on every side.
  const side = Math.max(w, h) * 2.4;
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <Image source={BACKDROP} resizeMode="cover" fadeDuration={0} style={{ position: 'absolute', left: (w - side) / 2, top: (h - side) / 2, width: side, height: side }} />
      <View style={{ position: 'absolute', left: (w - side) / 2, top: (h - side) / 2, width: side, height: side, backgroundColor: '#05060499' }} />
      <PackCanvas w={w} h={h} paint={paint} handle={handle} />
      <View
        {...pan.panHandlers} testID="pack-touch" accessible accessibilityRole="button"
        accessibilityLabel={phase === 'summary' ? 'Your new cards' : 'Pack opening. Swipe across the top of the pack to tear it open, then tap to turn each card.'}
        style={{ position: 'absolute', left: -200 * u, top: -200 * u, right: -200 * u, bottom: -200 * u }}
      />
      {phase === 'summary' && show.list.length > MOST_AT_ONCE ? <Many cards={show.list} kept={show.kept} /> : null}
      {phase === 'summary'
        ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: 14 * u, alignItems: 'center' }}><Button testID="pack-done" label="Done" onPress={() => { playSfx('ui_confirm'); onDone(); }} w={250} /></View>
        : <View style={{ position: 'absolute', right: 12 * u, bottom: 12 * u }}><Button testID="pack-skip" label="Skip" onPress={skip} w={170} art={SKIN['btn-wide-blue']} /></View>}
    </View>
  );
}

/** A long list of cards, three in a row and large enough to read, in a list that scrolls. */
function Many({ cards, kept }: { cards: PackCard[]; kept: number }) {
  const { u, w, h } = useStage();
  const cols = 3, gap = 14, cw = (w * 0.92 - gap * (cols - 1)) / cols, ch = cw / CARD_RATIO;
  const top = Math.max(18, Math.min(40, h * u * 0.06)) / u * 1.5 + h * 0.03 + 10, bottom = 14 + 250 / 2.284 + 12;
  return (
    <ScrollView
      testID="pack-cards" showsVerticalScrollIndicator
      style={{ position: 'absolute', left: 0, top: top * u, width: w * u, height: (h - top - bottom) * u }}
      contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: gap * u, rowGap: 16 * u, paddingHorizontal: w * 0.04 * u, paddingTop: 14 * u, paddingBottom: 18 * u }}
    >
      {cards.map((p, i) => {
        const art = cardOf(p.creature), grand = grandOf(p, art), words = [p.fresh ? 'NEW' : p.copy ? `Copy ${p.copy}` : '', FINISH_WORD[p.finish]].filter(Boolean).join(' · ');
        return (
          <View key={i} style={{ width: cw * u, alignItems: 'center' }}>
            <View style={{ width: cw * u, height: ch * u }}>
              {RANK[p.rarity] > 2 ? <Image source={EDGE[p.rarity]} fadeDuration={0} style={{ position: 'absolute', left: -cw * 0.215 * u, top: -ch * 0.152 * u, width: cw * 1.43 * u, height: ch * 1.304 * u, opacity: 0.8 }} /> : null}
              <Image source={art ? art.image : BACK} fadeDuration={0} resizeMode="contain" style={{ width: cw * u, height: ch * u }} />
              {art ? null : (
                <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center' }}>
                  <View style={{ backgroundColor: '#050604e0', borderRadius: 6 * u, paddingVertical: 6 * u, marginHorizontal: 4 * u, alignItems: 'center' }}>
                    <T size={17} color={GOLD}>NEW CREATURE</T>
                    <T size={15} style={{ textAlign: 'center' }}>Update the game to see it</T>
                  </View>
                </View>
              )}
            </View>
              {grand === 'royal' ? <Image source={CROWN.image} fadeDuration={0} style={{ position: 'absolute', left: cw * 0.3 * u, top: (-cw * 0.4 / CROWN.ratio) * 0.5 * u, width: cw * 0.4 * u, height: (cw * 0.4 / CROWN.ratio) * u }} /> : null}
            <T size={19} lines={1} shade style={{ marginTop: 6 * u, textAlign: 'center' }}>{art ? art.name : 'New creature'}</T>
            {grand ? <T size={16} color={GOLD} shade>{GRAND_WORD[grand]}</T> : null}
            {words ? <T size={16} color={p.fresh ? GOLD : STEEL} shade>{words}</T> : null}
          </View>
        );
      })}
      {kept ? <View style={{ width: '100%', alignItems: 'center' }}><T size={17} color={SILVER} shade>{`${kept} ${kept === 1 ? 'copy' : 'copies'} kept for evolving`}</T></View> : null}
    </ScrollView>
  );
}
