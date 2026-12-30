// Fits the game to any screen. The game is drawn wide inside the safe area; on a phone held upright
// it is turned on its side, and in a tall desktop window it is centered. In the phone apps the player can
// choose an upright game instead: lanes run up the screen and enemies come from the top.
import { createContext, ReactNode, useContext, useMemo } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLS, LANES } from '../game/data';
import { TEST_TOOLS } from '../testing';
import { useSave } from '../save';

export interface Stage {
  /** Size of one design unit in real pixels. Every size in the UI is multiplied by this. */
  u: number;
  w: number;
  h: number;
  /** Drawn a quarter turned, on a phone held upright. */
  turned?: boolean;
  /** The upright game. */
  up?: boolean;
  /** `cell` is a tile's length along its lane and `row` the lane's width; w and h are as seen on the screen. */
  lawn: { x: number; y: number; cell: number; row: number; w: number; h: number };
}

/** The upright game is for the phone apps. The website stays wide; #upright shows it in test builds. */
export const CAN_STAND = Platform.OS !== 'web' || (TEST_TOOLS && typeof location !== 'undefined' && location.hash === '#upright');

/** The upright game, in design units: 720 wide on phones. Bars at the top, cards and buttons at the bottom. */
export function tall(width: number, height: number): Stage {
  const aspect = Math.min(2.3, Math.max(1.3, height / width));
  const h = aspect >= 16 / 9 ? 720 * aspect : 1280;
  const w = h / aspect;
  const u = Math.min(width / w, height / h);
  // Below the lawn the Guardians stand, one at the foot of each lane.
  const top = 180, bottom = 308, guard = 100;
  const lawnH = h - top - bottom - guard, lawnW = Math.min(w - 20, lawnH * 0.9);
  return { u, w, h, up: true, lawn: { x: (w - lawnW) / 2, y: top, cell: lawnH / COLS, row: lawnW / LANES, w: lawnW, h: lawnH } };
}

/** A point on the lawn, in design units: `x` counts tiles from the player's side, `lane` lanes and parts of one. */
export const onLawn = ({ up, lawn: l }: Stage, lane: number, x: number) => (up ? { x: l.x + lane * l.row, y: l.y + l.h - x * l.cell } : { x: l.x + x * l.cell, y: l.y + lane * l.row });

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

/** Where the bottom bar's cards, panel and big button go in a battle. */
export function barOf({ up, w, h }: Stage, count: number, lefty: boolean) {
  const infoW = up ? 392 : 316, infoH = infoW / 2.01, goW = up ? 312 : 250, goH = goW / 1.84;
  // Upright the cards have a row of their own above the panel and the button.
  const cardsX = up ? 6 : lefty ? goW + 10 : infoW + 10, cardsW = up ? w - 12 : w - infoW - goW - 20;
  const cardW = Math.min(up ? 156 : 134, cardsW / count), cardH = (cardW - 4) / 0.914;
  return { infoW, infoH, goW, goH, cardW, cardH, cardsLeft: cardsX + (cardsW - cardW * count) / 2, barY: h - 4 - cardH - (up ? 176 : 0) };
}

const Ctx = createContext<Stage>(layout(1280, 720));
export const useStage = () => useContext(Ctx);

/** How far a finger has moved, in design units along the stage's own axes. */
export const dragOf = (s: Stage, g: { dx: number; dy: number }) => (s.turned ? { x: g.dy / s.u, y: -g.dx / s.u } : { x: g.dx / s.u, y: g.dy / s.u });

const coarse = () => Platform.OS !== 'web' || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);

export function StageView({ children, backdrop }: { children: ReactNode; backdrop: (s: Stage) => ReactNode }) {
  const win = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const { settings } = useSave();
  const up = CAN_STAND && settings.layout === 'upright';
  const turned = !up && win.height > win.width && win.width < 600 && coarse();
  const [fullW, fullH] = turned ? [win.height, win.width] : [win.width, win.height];
  // Turned a quarter clockwise, the stage's left edge sits at the top of the phone.
  const safe = turned
    ? { l: inset.top, r: inset.bottom, t: inset.right, b: inset.left }
    : { l: inset.left, r: inset.right, t: inset.top, b: inset.bottom };
  const availW = fullW - safe.l - safe.r;
  const availH = fullH - safe.t - safe.b;
  const stage = useMemo(() => ({ ...(up ? tall : layout)(Math.max(1, availW), Math.max(1, availH)), turned }), [availW, availH, turned, up]);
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
