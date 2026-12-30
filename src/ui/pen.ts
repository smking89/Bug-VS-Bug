// What the battlefield is drawn with. In a browser it paints on one canvas (Surface.web.tsx);
// on a phone every call becomes a plain view (Surface.tsx). paint.ts doesn't know which.
import type { ImageSourcePropType } from 'react-native';
import type { Strip } from '../art';

/** A point on screen that a picture is placed around, and turned and stretched about. */
export interface Place { x: number; y: number; rot?: number; sx?: number; sy?: number; alpha?: number }
export interface Pen {
  /** Whether painting a shape in one color costs no more than painting it plainly. */
  readonly cheapTint?: boolean;
  /** Names what is drawn next, so that a view is kept from one frame to the next. */
  key(name: string): void;
  /** Whether a sheet can be drawn right now at this frame size. Asking also starts loading it. */
  ready(strip: Strip, w: number, h: number): boolean;
  /** A picture in the box l, t, w, h measured from the place. `tint` paints its shape in one color. */
  image(src: ImageSourcePropType, at: Place, l: number, t: number, w: number, h: number, tint?: string): void;
  frame(strip: Strip, n: number, at: Place, l: number, t: number, w: number, h: number, tint?: string): void;
  oval(x: number, y: number, w: number, h: number, color: string): void;
  box(x: number, y: number, w: number, h: number, r: number, color: string): void;
  ring(x: number, y: number, d: number, line: number, color: string): void;
  /** One line of text centered on x, with its top at y. */
  text(s: string, x: number, y: number, size: number, scale: number, color: string, alpha: number): void;
}
