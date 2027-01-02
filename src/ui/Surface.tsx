// The battlefield on a phone: one Skia canvas painted once per frame, like the browser's.
// If a phone can't do that, or it ever fails, the slower views in ViewSurface.tsx take over.
import { type RefObject, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { PixelRatio, View } from 'react-native';
import type * as SkiaModule from '@shopify/react-native-skia';
import { drawn } from './drawn';
import { bodySize } from './paint';
import type { Pen } from './pen';
import { GroundPainter, type Scene } from './ground';
import { makeFont, makeSheets } from './sheets';
import { SkiaPen } from './skiaPen';
import { useStage } from './stage';
import { ViewSurface } from './ViewSurface';
import { warm } from './warm';

export interface SurfaceHandle { draw(): void }
interface Props { /** The lawn and weather, where the canvas paints those too. */ scene: Scene; paint: (pen: Pen) => void; handle: RefObject<SurfaceHandle | null>; /** Bugs whose movement should be ready. */ forms: string; /** The canvas gave up. */ onFail: () => void }

export type Kit = { lib: typeof SkiaModule; sheetFor: ReturnType<typeof makeSheets>; font: ReturnType<typeof makeFont>; sharp: number };
let kit: Kit | null | undefined;
/** Why the canvas isn't used, for the sound and speed check. */
export let drawingTrouble = '';
/** Skia with its pictures and font, or null on a phone without it. Shared with the pack opening (packs/PackCanvas.tsx). */
export function open(): Kit | null {
  if (kit !== undefined) return kit;
  try {
    // Asked for here and not at the top, so a phone without it still starts the game.
    const lib = require('@shopify/react-native-skia') as typeof SkiaModule;
    if (!(globalThis as { SkiaViewApi?: unknown }).SkiaViewApi) throw new Error('This phone has no canvas');
    kit = { lib, sheetFor: makeSheets(lib.Skia), font: makeFont(lib.Skia, require('@expo-google-fonts/saira-condensed/800ExtraBold/SairaCondensed_800ExtraBold.ttf')), sharp: Math.min(2, PixelRatio.get()) };
  } catch (e) { fail(e); }
  return kit ?? null;
}
function fail(e: unknown) { kit = null; drawingTrouble = e instanceof Error ? e.message : String(e); }
export const drawnWith = () => (kit ? 'Canvas' : kit === null ? `Views (${drawingTrouble})` : 'Not started');

/** Whether the canvas draws the battle, the lawn and weather included. */
export const paintsGround = () => !!open();
drawn.onCanvas = paintsGround;
export function Surface(props: Props) {
  const [broken, setBroken] = useState(false);
  const k = broken ? null : open();
  return k ? <SkiaSurface {...props} kit={k} onFail={(e) => { fail(e); setBroken(true); props.onFail(); }} /> : <ViewSurface {...props} />;
}

function SkiaSurface({ paint, scene, handle, forms, kit: { lib, sheetFor, font, sharp }, onFail }: Omit<Props, 'onFail'> & { kit: Kit; onFail: (e: unknown) => void }) {
  const stage = useStage();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [pen] = useState(() => new SkiaPen(lib.Skia, sheetFor, sharp, font));
  const [ground] = useState(() => new GroundPainter(lib.Skia, sheetFor, sharp));
  const [recorder] = useState(() => lib.Skia.PictureRecorder());
  const view = useRef<SkiaModule.SkiaPictureView>(null);
  const old = useRef<SkiaModule.SkPicture[]>([]);
  const latest = useRef(() => {});
  latest.current = () => {
    const at = view.current;
    if (!at || !size) return;
    try {
      const canvas = recorder.beginRecording({ x: 0, y: 0, ...size });
      ground.under(canvas, stage, scene);
      pen.begin(canvas);
      paint(pen);
      ground.over(canvas, stage, scene);
      const picture = recorder.finishRecordingAsPicture();
      const api = (globalThis as unknown as { SkiaViewApi: { setJsiProperty(id: number, name: string, v: unknown): void; requestRedraw(id: number): void } }).SkiaViewApi;
      api.setJsiProperty(at.nativeId, 'picture', picture);
      api.requestRedraw(at.nativeId);
      // Given back by hand a few frames later: waiting for the clean-up would pile up thousands.
      old.current.push(picture);
      if (old.current.length > 4) old.current.shift()!.dispose();
    } catch (e) { onFail(e); }
  };
  useImperativeHandle(handle, () => ({ draw: () => latest.current() }), []);
  // Also when something was picked or the window changed while the battle is paused.
  useLayoutEffect(() => { latest.current(); });
  useEffect(() => { try { warm(sheetFor, forms, stage, bodySize(stage) * sharp, sharp); } catch (e) { onFail(e); } }, [forms, stage]);
  // Pictures arrive a moment after they are asked for, also before the first wave when little else moves.
  useEffect(() => { const id = setInterval(() => latest.current(), 250); return () => clearInterval(id); }, []);
  const Canvas = lib.SkiaPictureView;
  return (
    <View pointerEvents="none" onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize({ width, height }); }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      <Canvas ref={view} style={{ flex: 1 }} />
    </View>
  );
}
