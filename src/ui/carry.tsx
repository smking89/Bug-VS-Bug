// Drag and drop on the team screen: hold or pull something, carry its picture, let go over a slot.
// Lists still scroll: on a touch screen something in a list is picked up by holding it, or by pulling it sideways.
import { type ComponentRef, createContext, type ReactNode, type RefCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, type GestureResponderEvent, PanResponder, Platform, type StyleProp, View, type ViewStyle } from 'react-native';
import { playSfx } from '../audio/sfx';
import { dragOf, useStage } from './stage';

export interface Load {
  /** What the finger carries, and how large, in design units. */
  picture: ReactNode; size: number;
  /** The slot it is lifted out of, if it was in one. */ from?: string;
  /** Not in a list, so any pull picks it up. */ loose?: boolean;
  /** Where it can go. */ fits: (spot: string) => boolean;
  /** Let go over a slot it fits, or over nothing. */ drop: (spot: string | null) => void;
}
type Node = ComponentRef<typeof View>;
const HOLD = 200;
const Arm = createContext<(load: Load, e: GestureResponderEvent) => void>(() => {});
const Spots = createContext<Map<string, Node>>(new Map());
const Held = createContext<{ load: Load; over: string | null } | null>(null);
export const useHeld = () => useContext(Held);

type Box = { x: number; y: number; w: number; h: number };
const measure = (v: Node, to: (b: Box) => void) => v.measureInWindow((x, y, w, h) => to({ x, y, w, h }));

export function Carrier({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const stage = useStage(), { u } = stage;
  const root = useRef<Node>(null), spots = useRef(new Map<string, Node>()).current;
  const [held, setHeld] = useState<{ load: Load; over: string | null } | null>(null);
  const [at] = useState(() => new Animated.ValueXY());
  const s = useRef({ load: null as Load | null, lifted: false, carried: false, mouse: false, ended: 0, over: null as string | null, x: 0, y: 0, home: null as Box | null, boxes: new Map<string, Box>(), timer: undefined as ReturnType<typeof setTimeout> | undefined, stage }).current;
  s.stage = stage;
  const act = useMemo(() => {
    const clear = () => { clearTimeout(s.timer); s.load = null; s.lifted = s.carried = false; s.over = null; setHeld(null); };
    const place = () => {
      const b = s.home;
      if (!b || !s.load) return;
      const { u, turned } = s.stage, x = turned ? s.y - b.y : s.x - b.x, y = turned ? b.x + b.w - s.x : s.y - b.y;
      at.setValue({ x: x - (s.load.size * u) / 2, y: y - s.load.size * u * (s.mouse ? 0.5 : 0.75) });
      let best: string | null = null, near = Infinity;
      for (const [key, r] of s.boxes) {
        const slack = 10 * u;
        if (s.x < r.x - slack || s.x > r.x + r.w + slack || s.y < r.y - slack || s.y > r.y + r.h + slack || !s.load.fits(key)) continue;
        const d = Math.hypot(s.x - r.x - r.w / 2, s.y - r.y - r.h / 2);
        if (d < near) { near = d; best = key; }
      }
      if (best !== s.over) { s.over = best; setHeld({ load: s.load, over: best }); }
    };
    const lift = () => {
      const load = s.load;
      if (!load || s.lifted || !root.current) return;
      clearTimeout(s.timer);
      s.lifted = true; s.home = null; s.boxes.clear();
      measure(root.current, (b) => { s.home = b; place(); });
      spots.forEach((v, key) => measure(v, (b) => { s.boxes.set(key, b); place(); }));
      playSfx('card_select');
      setHeld({ load, over: null });
    };
    const arm = (load: Load, e: GestureResponderEvent) => {
      clear();
      s.load = load; s.x = e.nativeEvent.pageX; s.y = e.nativeEvent.pageY;
      if (!s.mouse) s.timer = setTimeout(lift, HOLD);
    };
    const end = (drop: boolean) => {
      const { load, over } = s;
      s.ended = Date.now();
      clear();
      if (drop && load) load.drop(over);
    };
    const pan = PanResponder.create({
      onMoveShouldSetPanResponderCapture: (e, g) => {
        if (!s.load) return false;
        if (s.lifted) return true;
        const d = dragOf(s.stage, g);
        if (Math.hypot(d.x, d.y) * s.stage.u < 6) return false;
        // Up and down belongs to the list.
        if (!s.mouse && !s.load.loose && Math.abs(d.y) > Math.abs(d.x) * 0.8) { clear(); return false; }
        s.x = e.nativeEvent.pageX; s.y = e.nativeEvent.pageY;
        lift();
        return true;
      },
      onPanResponderGrant: () => { s.carried = true; },
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (e) => { s.x = e.nativeEvent.pageX; s.y = e.nativeEvent.pageY; place(); },
      onPanResponderRelease: () => end(true),
      onPanResponderTerminate: () => end(false),
    });
    /** The finger left without carrying anything anywhere. */
    const letGo = () => { if (!s.carried) clear(); };
    return { arm, clear, letGo, pan };
  }, [s, spots, at]);
  useEffect(() => {
    if (Platform.OS !== 'web') return act.clear;
    const down = (e: PointerEvent) => { s.mouse = e.pointerType === 'mouse'; };
    // The page must not scroll, start its own picture drag or open a menu while something is carried, and letting go is not a click.
    const still = (e: Event) => { if (s.lifted && e.cancelable) e.preventDefault(); }, never = (e: Event) => { if (s.load) e.preventDefault(); };
    const click = (e: Event) => { if (Date.now() - s.ended < 60) { e.stopPropagation(); e.preventDefault(); } };
    const all: [string, (e: any) => void, AddEventListenerOptions][] = [['pointerdown', down, { capture: true }], ['touchmove', still, { passive: false }], ['dragstart', never, {}], ['contextmenu', never, {}], ['mouseup', act.letGo, {}], ['click', click, { capture: true }]];
    for (const [name, f, o] of all) window.addEventListener(name, f, o);
    return () => { for (const [name, f, o] of all) window.removeEventListener(name, f, o); act.clear(); };
  }, [act, s]);
  return (
    <Arm.Provider value={act.arm}><Spots.Provider value={spots}><Held.Provider value={held}>
      {/* The web build finds a shared parent only if it isn't the outermost one that listens, so there is one more around it. */}
      <View onMoveShouldSetResponder={() => false} accessibilityViewIsModal style={style}>
      <View ref={root} {...act.pan.panHandlers} onTouchEnd={act.letGo} onTouchCancel={act.letGo} style={{ flex: 1 }}>
        {children}
        {held ? (
          <Animated.View pointerEvents="none" testID="carried" style={{ position: 'absolute', left: 0, top: 0, width: held.load.size * u, height: held.load.size * u, alignItems: 'center', justifyContent: 'center', transform: [{ translateX: at.x }, { translateY: at.y }, { scale: held.over ? 1.2 : 1.05 }] }}>
            {held.load.picture}
          </Animated.View>
        ) : null}
      </View>
      </View>
    </Held.Provider></Spots.Provider></Arm.Provider>
  );
}

/** Around anything that can be picked up. `load` is asked only when it is touched. */
export function Liftable({ load, children, style }: { load: () => Load | null; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const arm = useContext(Arm);
  return <View style={style} onStartShouldSetResponderCapture={(e) => { const l = load(); if (l) arm(l, e); return false; }}>{children}</View>;
}

/** A slot things can be dropped on: give `ref` to its view. */
export function useSpot(key: string): { ref: RefCallback<Node>; /** Something that fits hangs over it. */ lit: boolean; /** It would fit. */ open: boolean; /** Its own content is in the air. */ empty: boolean } {
  const spots = useContext(Spots), held = useHeld();
  const ref = useMemo(() => (v: Node | null) => { if (v) spots.set(key, v); else spots.delete(key); }, [spots, key]);
  return { ref, lit: held?.over === key, open: !!held?.load.fits(key), empty: held?.load.from === key };
}
