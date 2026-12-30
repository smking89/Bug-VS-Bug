// The battlefield on a phone: every call to the pen becomes one view. Only this part is redrawn
// each frame; the buttons and cards around it are left alone.
import { type ReactNode, type RefObject, useImperativeHandle, useState } from 'react';
import { Image, type ImageSourcePropType, View } from 'react-native';
import type { Strip } from '../art';
import { T } from './kit';
import type { Pen, Place } from './pen';
import { getSave } from '../save';
import { loaded, Warm } from './Sprite';
import { useStage } from './stage';

export interface SurfaceHandle { draw(): void }

class ViewPen implements Pen {
  nodes: ReactNode[] = [];
  private name = '';
  private n = 0;
  constructor(private readonly u: number) {}
  key(name: string) { this.name = name; this.n = 0; }
  private next() { return `${this.name}.${this.n++}`; }
  ready(strip: Strip) { return loaded.has(strip.sheet); }
  private put(at: Place, l: number, t: number, w: number, h: number) {
    const turned = at.rot || (at.sx ?? 1) !== 1 || (at.sy ?? 1) !== 1;
    return {
      position: 'absolute', left: at.x + l, top: at.y + t, width: w, height: h, opacity: at.alpha ?? 1,
      ...(turned ? { transformOrigin: [-l, -t, 0] as [number, number, number], transform: [{ rotate: `${at.rot ?? 0}rad` }, { scaleX: at.sx ?? 1 }, { scaleY: at.sy ?? 1 }] } : null),
    } as const;
  }
  image(src: ImageSourcePropType, at: Place, l: number, t: number, w: number, h: number, tint?: string) {
    this.nodes.push(<Image key={this.next()} source={src} fadeDuration={0} resizeMode="stretch" style={[this.put(at, l, t, w, h), { tintColor: tint }]} />);
  }
  frame(strip: Strip, n: number, at: Place, l: number, t: number, w: number, h: number, tint?: string) {
    const cols = strip.cols ?? strip.frames, rows = Math.ceil(strip.frames / cols);
    const pw = Math.round(w), ph = Math.round(h); // whole pixels, so a neighboring frame never bleeds in
    this.nodes.push(
      <View key={this.next()} style={[this.put(at, l, t, pw, ph), { overflow: 'hidden' }]}>
        <Image source={strip.sheet} fadeDuration={0} resizeMode="stretch" resizeMethod="scale" style={{ width: pw * cols, height: ph * rows, tintColor: tint, transform: [{ translateX: -(n % cols) * pw }, { translateY: -Math.floor(n / cols) * ph }] }} />
      </View>,
    );
  }
  oval(x: number, y: number, w: number, h: number, color: string) { this.box(x, y, w, h, w, color); }
  box(x: number, y: number, w: number, h: number, r: number, color: string) {
    this.nodes.push(<View key={this.next()} style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: r, backgroundColor: color }} />);
  }
  ring(x: number, y: number, d: number, line: number, color: string) {
    this.nodes.push(<View key={this.next()} style={{ position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: d, borderWidth: line, borderColor: color }} />);
  }
  text(s: string, x: number, y: number, size: number, scale: number, color: string, alpha: number) {
    this.nodes.push(<View key={this.next()} style={{ position: 'absolute', left: x - 150, top: y, width: 300, alignItems: 'center', opacity: alpha, transform: [{ scale }] }}><T size={size / this.u} color={color} shade lines={1}>{s}</T></View>);
  }
}

export function Surface({ paint, handle, forms }: { paint: (pen: Pen) => void; handle: RefObject<SurfaceHandle | null>; /** Bugs whose movement should be ready. */ forms: string }) {
  const { u } = useStage();
  const [, redraw] = useState(0);
  useImperativeHandle(handle, () => ({ draw: () => redraw((n) => n + 1) }), []);
  const pen = new ViewPen(u);
  paint(pen);
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}><Warm forms={forms} guard={getSave().guard} />{pen.nodes}</View>;
}
