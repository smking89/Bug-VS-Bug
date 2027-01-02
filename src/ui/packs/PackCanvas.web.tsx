// The pack opening's canvas in a browser, painted with the battlefield's pen.
import { createElement, type RefObject, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { Pen } from '../pen';
import { CanvasPen } from '../Surface.web';

export interface CanvasHandle { draw(): void }
export function PackCanvas({ w, h, paint, handle }: { /** Size in screen points. */ w: number; h: number; paint: (pen: Pen) => void; handle: RefObject<CanvasHandle | null> }) {
  const el = useRef<HTMLCanvasElement>(null);
  const pen = useRef<CanvasPen>(null);
  const latest = useRef(() => {});
  latest.current = () => {
    if (!el.current) return;
    pen.current ??= new CanvasPen(el.current.getContext('2d')!);
    pen.current.begin(w, h);
    paint(pen.current);
  };
  useImperativeHandle(handle, () => ({ draw: () => latest.current() }), []);
  useLayoutEffect(() => { latest.current(); });
  return createElement('canvas', { ref: el, style: { position: 'absolute', left: 0, top: 0, width: w, height: h, pointerEvents: 'none' } });
}
