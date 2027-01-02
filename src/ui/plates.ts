// The shared look of buttons, panels and words, for every screen (koba, 2027-01-02: no horns on any
// frame, words and icons always inside their plate, one calm style). Sizes are in design units: the
// upright stage is 720 wide, so 40 here is 20 points on a 360 point phone.

/** Two colours for words, always on a dark ground: cream for normal words, gold for what matters. */
export const CREAM = '#f3e6c4';
export const GOLD_WORD = '#ffd75a';
export const GOOD = '#7dff8c';

/** Four sizes, nothing smaller. Titles and FIGHT use the logo's painted letters instead of type. */
export const SIZE = { title: 60, button: 40, normal: 32, small: 28 } as const;

/** The stone plates, one painting in six colours. They have cut corners, a thin chiseled gold edge and no horns.
 *  - gold: the one main button of a screen (FIGHT, Open, Buy)
 *  - emerald: go on or confirm; blue: other actions; purple: the Kingdom Pass; crimson: back or danger
 *  - black: panels (thick edge), and name plates and counters (thin edge) */
export type PlateColor = 'emerald' | 'blue' | 'purple' | 'crimson' | 'black' | 'gold';

/** The plate picture: its size, and how much of each side is the corner that must never be stretched. */
export const PLATE_ART = { w: 1070, h: 239, corner: 45 } as const;
/** How thick the gold edge is drawn. A word's box is the plate less this on every side. */
export const EDGE = { thin: 16, normal: 24, panel: 28, main: 36 } as const;
export type EdgeKind = keyof typeof EDGE;

/** The part of a plate that words and icons may use: inside the gold edge, with a little air. */
export function faceOf(w: number, h: number, edge: EdgeKind = 'normal') {
  const e = EDGE[edge] * 0.62, air = Math.min(10, w * 0.03);
  return { x: e + air, y: e, w: w - 2 * (e + air), h: h - 2 * e };
}

/** How wide a line of the game's type is, in sizes. The same figures as kit.tsx. */
export const widthOf = (text: string) => [...text].reduce((n, c) => n + (/[WM@]/.test(c) ? 0.82 : /[wm]/.test(c) ? 0.74 : /[Iil1.,:;'! ]/.test(c) ? 0.27 : /[A-Z0-9]/.test(c) ? 0.52 : 0.47), 0);

/** The size a word is drawn at so that it stays on its plate: `most`, or smaller when the word is long. */
export function wordSize(text: string, w: number, h: number, most: number, edge: EdgeKind = 'normal', taken = 0) {
  const f = faceOf(w, h, edge);
  return Math.min(most, f.h * 0.82, (f.w - taken) / Math.max(1.5, widthOf(text)));
}

/** 12,480 is shown as 12.5K and 1,204,000 as 1.2M, so a counter never outgrows its plate. */
export function short(n: number) {
  if (n < 10000) return n.toLocaleString('en-US');
  const cut = (v: number, one: boolean) => (one ? (Math.floor(v * 10) / 10).toFixed(1).replace(/\.0$/, '') : String(Math.floor(v)));
  if (n < 1e6) return `${cut(n / 1e3, n < 1e5)}K`;
  if (n < 1e9) return `${cut(n / 1e6, n < 1e8)}M`;
  return `${cut(n / 1e9, n < 1e11)}B`;
}

/** The bottom bar: five arched tabs, the chosen one raised with its name. Sizes for a stage `w` wide. */
export function navOf(w: number) {
  const tab = w / 5, barH = (w * 300) / 1466, shown = 124, chosenW = tab * 1.25, chosenH = (chosenW * 320) / 332;
  return { tab, barH, shown, chosenW, chosenH: Math.min(chosenH, 172), height: 172 };
}
