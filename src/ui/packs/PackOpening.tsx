// The pack opening screen: a sealed pack is torn open and its cards are turned over one by one, rarest last.
// It takes a finished list of cards and rolls nothing: the server fills real packs (open_pack), game/packs.ts the test packs.
//   <PackOpening size="booster" packs={opened.packs} onDone={...} />
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, PanResponder, View } from 'react-native';
import { SKIN } from '../../art';
import { playSfx } from '../../audio/sfx';
import { useBack } from '../back';
import { Button } from '../kit';
import type { Pen } from '../pen';
import { dragOf, useStage } from '../stage';
import { BACKDROP } from './art';
import { type CanvasHandle, PackCanvas } from './PackCanvas';
import { Show } from './show';
import type { OpenedPack, PackSize } from './types';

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
      {phase === 'summary'
        ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: 14 * u, alignItems: 'center' }}><Button testID="pack-done" label="Done" onPress={() => { playSfx('ui_confirm'); onDone(); }} w={250} /></View>
        : <View style={{ position: 'absolute', right: 12 * u, bottom: 12 * u }}><Button testID="pack-skip" label="Skip" onPress={skip} w={170} art={SKIN['btn-wide-blue']} /></View>}
    </View>
  );
}
