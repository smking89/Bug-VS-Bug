// Plays the reward shows over whatever screen is open. Mounted once, in App.tsx; it is nothing at all until
// giveRewards (give.ts) hands it something. A tap anywhere skips.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { type CanvasHandle, PackCanvas } from '../packs/PackCanvas';
import type { Pen } from '../pen';
import { useStage } from '../stage';
import { T } from '../kit';
import { nextGiven, onGiven } from './give';
import { Show } from './show';

export function Rewards() {
  const stage = useStage();
  const { u } = stage, w = stage.w * u, h = stage.h * u;
  const [on, setOn] = useState(false);
  const handle = useRef<CanvasHandle>(null);
  const [show] = useState(() => new Show(w, h, () => setOn(false)));
  const size = useRef({ w, h, u });
  size.current = { w, h, u };
  useEffect(() => { show.fit(w, h); }, [show, w, h]);

  useEffect(() => {
    const take = () => {
      for (let g = nextGiven(); g; g = nextGiven()) {
        const { w: sw, h: sh, u: su } = size.current;
        show.play({ list: g.list, big: g.big, before: g.before, from: g.from ? { x: g.from.x * su, y: g.from.y * su } : { x: sw / 2, y: sh * 0.58 } });
        setOn(true);
      }
    };
    take();
    return onGiven(take);
  }, [show]);

  useEffect(() => {
    if (!on) return;
    let raf = 0, last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      show.tick(now - last);
      last = now;
      handle.current?.draw();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [on, show]);

  const paint = useMemo(() => (pen: Pen) => show.paint(pen), [show]);
  if (!on) return null;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <PackCanvas w={w} h={h} paint={paint} handle={handle} />
      <Pressable testID="reward-skip" accessibilityRole="button" accessibilityLabel="Skip the reward show" onPress={() => show.skip()} style={{ position: 'absolute', left: -200 * u, top: -200 * u, right: -200 * u, bottom: -200 * u }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 130 * u, alignItems: 'center' }}><T size={30} bold={false} shade color="#ffffffd0">Tap to skip</T></View>
    </View>
  );
}
