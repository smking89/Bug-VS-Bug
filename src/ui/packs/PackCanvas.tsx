// The pack opening's canvas on a phone: one Skia picture per frame, painted with the battlefield's pen.
// Without Skia, or if it ever fails, the slower views of ViewSurface.tsx take over.
import { type RefObject, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import type * as SkiaModule from '@shopify/react-native-skia';
import type { Pen } from '../pen';
import { SkiaPen } from '../skiaPen';
import { type Kit, open } from '../Surface';
import { ViewSurface } from '../ViewSurface';

export interface CanvasHandle { draw(): void }
interface Props { /** Size in screen points. */ w: number; h: number; paint: (pen: Pen) => void; handle: RefObject<CanvasHandle | null> }

export function PackCanvas(props: Props) {
  const [broken, setBroken] = useState(false);
  const kit = broken ? null : open();
  return kit ? <Skia {...props} kit={kit} onFail={() => setBroken(true)} /> : <ViewSurface paint={props.paint} handle={props.handle} forms="" />;
}

function Skia({ w, h, paint, handle, kit: { lib, sheetFor, font, sharp }, onFail }: Props & { kit: Kit; onFail: () => void }) {
  const [pen] = useState(() => new SkiaPen(lib.Skia, sheetFor, sharp, font));
  const [recorder] = useState(() => lib.Skia.PictureRecorder());
  const view = useRef<SkiaModule.SkiaPictureView>(null);
  const old = useRef<SkiaModule.SkPicture[]>([]);
  const latest = useRef(() => {});
  latest.current = () => {
    const at = view.current;
    if (!at) return;
    try {
      pen.begin(recorder.beginRecording({ x: 0, y: 0, width: w, height: h }));
      paint(pen);
      const picture = recorder.finishRecordingAsPicture();
      const api = (globalThis as unknown as { SkiaViewApi: { setJsiProperty(id: number, name: string, v: unknown): void; requestRedraw(id: number): void } }).SkiaViewApi;
      api.setJsiProperty(at.nativeId, 'picture', picture);
      api.requestRedraw(at.nativeId);
      // Given back by hand a few frames later, as in Surface.tsx.
      old.current.push(picture);
      if (old.current.length > 4) old.current.shift()!.dispose();
    } catch { onFail(); }
  };
  useImperativeHandle(handle, () => ({ draw: () => latest.current() }), []);
  useLayoutEffect(() => { latest.current(); });
  const Canvas = lib.SkiaPictureView;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }}>
      <Canvas ref={view} style={{ flex: 1 }} />
    </View>
  );
}
