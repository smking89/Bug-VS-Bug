// Fits the game to any screen. The game is drawn in landscape inside the safe area; on a
// phone held upright it is turned on its side, and in a tall desktop window it is centered.
import { createContext, ReactNode, useContext, useMemo } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLS, LANES } from '../game/data';

export interface Stage {
  /** Size of one design unit in real pixels. Every size in the UI is multiplied by this. */
  u: number;
  w: number;
  h: number;
  /** Drawn a quarter turned, on a phone held upright. */
  turned?: boolean;
  lawn: { x: number; y: number; cell: number; row: number; w: number; h: number };
}

/** Pure layout, in design units: 720 tall on phones, 1280 wide on squarer screens. */
export function layout(width: number, height: number): Stage {
  const aspect = Math.min(2.2, Math.max(1.3, width / height));
  const w = aspect >= 16 / 9 ? 720 * aspect : 1280;
  const h = w / aspect;
  const u = Math.min(width / w, height / h);
  const top = 100, bottom = 146, left = 142, right = 14;
  const lawnW = Math.min(w - left - right, 1360);
  const lawnH = h - top - bottom;
  const x = left + (w - left - right - lawnW) / 2;
  return { u, w, h, lawn: { x, y: top, cell: lawnW / COLS, row: lawnH / LANES, w: lawnW, h: lawnH } };
}

const Ctx = createContext<Stage>(layout(1280, 720));
export const useStage = () => useContext(Ctx);

/** How far a finger has moved, in design units along the stage's own axes. */
export const dragOf = (s: Stage, g: { dx: number; dy: number }) => (s.turned ? { x: g.dy / s.u, y: -g.dx / s.u } : { x: g.dx / s.u, y: g.dy / s.u });

const coarse = () => Platform.OS !== 'web' || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);

export function StageView({ children, backdrop }: { children: ReactNode; backdrop: (s: Stage) => ReactNode }) {
  const win = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const turned = win.height > win.width && win.width < 600 && coarse();
  const [fullW, fullH] = turned ? [win.height, win.width] : [win.width, win.height];
  // Turned a quarter clockwise, the stage's left edge sits at the top of the phone.
  const safe = turned
    ? { l: inset.top, r: inset.bottom, t: inset.right, b: inset.left }
    : { l: inset.left, r: inset.right, t: inset.top, b: inset.bottom };
  const availW = fullW - safe.l - safe.r;
  const availH = fullH - safe.t - safe.b;
  const stage = useMemo(() => ({ ...layout(Math.max(1, availW), Math.max(1, availH)), turned }), [availW, availH, turned]);
  const pxW = stage.w * stage.u, pxH = stage.h * stage.u;
  return (
    <View style={{ flex: 1, backgroundColor: '#26380f', overflow: 'hidden' }}>
      <View
        style={{
          position: 'absolute', width: fullW, height: fullH, overflow: 'hidden',
          left: (win.width - fullW) / 2, top: (win.height - fullH) / 2,
          transform: turned ? [{ rotate: '90deg' }] : [],
        }}
      >
        <View
          style={{
            position: 'absolute', width: pxW, height: pxH,
            left: safe.l + (availW - pxW) / 2, top: safe.t + (availH - pxH) / 2,
          }}
        >
          {backdrop(stage)}
          <Ctx.Provider value={stage}>{children}</Ctx.Provider>
        </View>
      </View>
    </View>
  );
}
