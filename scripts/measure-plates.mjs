// Measures where words belong on each painted button and name plate: the inner face, inside its frame.
// From the middle of the picture it walks out, row by row and column by column, until the paint stops
// looking like the face. Writes src/ui/plates.generated.ts; `node scripts/measure-plates.mjs sheet.png` also
// saves a sheet with the measured areas drawn in, to check by eye.
import sharp from 'sharp';
import { readdirSync, writeFileSync } from 'node:fs';
const DIR = 'assets/art/ui-art/';
const PLATES = process.env.PLATES?.split(',') ?? ['btn-wide-green', 'btn-wide-blue', 'btn-wide-red', 'text-field', 'name-plate', 'btn-small-red', 'plaque-title', 'btn-ready-green', 'btn-ready-red', 'panel-info', 'panel-dialog', 'panel-menu', 'speech-bubble', 'tab', 'tab-selected'];
const out = {}, tiles = [];
for (const name of PLATES) {
  const file = DIR + name + '.webp';
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info, px = (x, y) => { const i = (y * W + x) * 4; return [data[i], data[i + 1], data[i + 2], data[i + 3]]; };
  // The face's color: the median of a patch in the middle.
  const mid = []; for (let y = Math.round(H * 0.45); y < H * 0.6; y++) for (let x = Math.round(W * 0.4); x < W * 0.6; x++) mid.push(px(x, y));
  const med = [0, 1, 2].map((c) => mid.map((p) => p[c]).sort((a, b) => a - b)[mid.length >> 1]);
  const lum = (p) => 0.3 * p[0] + 0.6 * p[1] + 0.1 * p[2], sat = (p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]);
  // A pixel belongs to the frame when it is clearly gold: brighter and yellower than the face.
  const gold = (p) => p[3] < 128 || (p[0] > 120 && p[0] > p[2] * 1.5 && p[1] > p[2] * 1.15 && Math.abs(p[0] - med[0]) + Math.abs(p[1] - med[1]) + Math.abs(p[2] - med[2]) > 150);
  const share = (cells) => cells.filter((c) => gold(px(...c))).length / cells.length;
  const walk = (from, to, step, cells) => { let last = from; for (let v = from; step > 0 ? v <= to : v >= to; v += step) { if (share(cells(v)) > 0.3) break; last = v; } return last; };
  const xs = (a, b) => Array.from({ length: Math.round(W * (b - a)) }, (_, i) => Math.round(W * a) + i), ys = (a, b) => Array.from({ length: Math.round(H * (b - a)) }, (_, i) => Math.round(H * a) + i);
  const cy = Math.round(H * 0.53), cx = W >> 1;
  const top = walk(cy, 0, -1, (y) => xs(0.3, 0.7).map((x) => [x, y])), bottom = walk(cy, H - 1, 1, (y) => xs(0.3, 0.7).map((x) => [x, y]));
  const left = walk(cx, 0, -1, (x) => ys(top / H + 0.1 * (bottom - top) / H, bottom / H - 0.1 * (bottom - top) / H).map((y) => [x, y])), right = walk(cx, W - 1, 1, (x) => ys(top / H + 0.1 * (bottom - top) / H, bottom / H - 0.1 * (bottom - top) / H).map((y) => [x, y]));
  const r = (n) => Math.round(n * 1000) / 1000;
  out[name] = { x: r(left / W), y: r(top / H), w: r((right - left) / W), h: r((bottom - top) / H) };
  if (process.argv[2]) tiles.push(await sharp(await sharp(file).composite([{ input: await sharp({ create: { width: Math.max(1, right - left), height: Math.max(1, bottom - top), channels: 4, background: '#ff00ff66' } }).png().toBuffer(), left, top }]).png().toBuffer()).resize(420, 200, { fit: 'contain', background: '#333' }).png().toBuffer());
}
writeFileSync('src/ui/plates.generated.ts', `// Written by scripts/measure-plates.mjs: the inner face of each painted plate, as parts of its picture.\nexport const PLATE_AREA = ${JSON.stringify(out, null, 2).replace(/"([\w-]+)":/g, "'$1':").replace(/'(x|y|w|h)':/g, '$1:')} as const;\n`);
console.log(out);
if (process.argv[2]) await sharp({ create: { width: 420 * Math.min(4, tiles.length), height: 200 * Math.ceil(tiles.length / 4), channels: 3, background: '#333' } }).composite(tiles.map((input, i) => ({ input, left: (i % 4) * 420, top: (i >> 2) * 200 }))).png().toFile(process.argv[2]);
