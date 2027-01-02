// koba (2027-01-02): no horned frames on buttons and panels. This repaints the game's button and panel
// pictures with the plain stone plates from the home screen (assets/plates-src), at the same size and with
// the face in the same place, so every screen changes at once and words stay where they were measured.
// Run after import-art.mjs: node scripts/make-hornless.mjs [sheet.png to look at]
import sharp from 'sharp';
import { copyFileSync, readdirSync, readFileSync } from 'node:fs';
const DIR = 'assets/art/ui-art/', SRC = 'assets/plates-src/plate-';
const area = JSON.parse(readFileSync('src/ui/plates.generated.ts', 'utf8').match(/= (\{[\s\S]*\}) as const/)[1].replace(/'/g, '"').replace(/(\s)(x|y|w|h|tab):/g, '$1"$2":'));
/** Which stone each picture becomes, and how far the plate reaches past the measured face, in parts of the face's height. */
const MAKE = {
  'btn-wide-green': ['emerald', 0.12], 'btn-wide-blue': ['blue', 0.12], 'btn-wide-red': ['crimson', 0.12], 'btn-small-red': ['crimson', 0.2],
  'btn-ready-green': ['emerald', 0.1], 'btn-ready-red': ['crimson', 0.1],
  'text-field': ['black', 0.1], 'name-plate': ['black', 0.12], 'plaque-title': ['black', 0.1], tab: ['black', 0.1], 'tab-selected': ['emerald', 0.1], 'panel-info': ['black', 0.08],
  'panel-dialog': ['black', 0.04], 'panel-menu': ['black', 0.04], 'speech-bubble': ['black', 0.08],
};
const C = 64, tiles = [];
for (const [name, [stone, grow]] of Object.entries(MAKE)) {
  const file = DIR + name + '.webp', { width: W, height: H } = await sharp(file).metadata(), a = area[name];
  if (!a) throw new Error(`No measured face for ${name}: add it to scripts/measure-plates.mjs`);
  const g = a.h * H * grow, x = Math.max(0, Math.round(a.x * W - g)), y = Math.max(0, Math.round(a.y * H - g));
  const w = Math.min(W - x, Math.round(a.w * W + 2 * g)), h = Math.min(H - y, Math.round(a.h * H + 2 * g));
  // Nine pieces: the corners keep their shape, the edges and the middle stretch.
  const src = sharp(SRC + stone + '.png'), { width: SW, height: SH } = await src.metadata(), c = Math.max(6, Math.min(Math.round(h * 0.2), Math.round(w * 0.2), C));
  const cols = [[0, C, 0, c], [C, SW - 2 * C, c, w - 2 * c], [SW - C, C, w - c, c]], rows = [[0, C, 0, c], [C, SH - 2 * C, c, h - 2 * c], [SH - C, C, h - c, c]];
  const parts = [];
  for (const [sy, sh, dy, dh] of rows) for (const [sx, sw, dx, dw] of cols) if (dw > 0 && dh > 0)
    parts.push({ input: await sharp(SRC + stone + '.png').extract({ left: sx, top: sy, width: sw, height: sh }).resize(dw, dh, { fit: 'fill' }).png().toBuffer(), left: x + dx, top: y + dy });
  const made = await sharp({ create: { width: W, height: H, channels: 4, background: '#00000000' } }).composite(parts).webp({ quality: 88, alphaQuality: 95 }).toBuffer();
  await sharp(made).toFile(file);
  if (process.argv[2]) tiles.push(await sharp(made).resize(420, 200, { fit: 'contain', background: '#445' }).flatten({ background: '#445' }).png().toBuffer());
}
console.log(`${Object.keys(MAKE).length} pictures repainted without horns`);
// koba (2027-01-02): the 3D look. assets/plates-3d holds finished pictures (3D renders of the plates above, and
// hornless versions of the icon buttons, shop tile, counter and name panel) at the same sizes and names; they go
// over this folder last, so an art import never paints over them. glow-*.webp there is the main buttons' crack light.
const ready = readdirSync('assets/plates-3d').filter((f) => f.endsWith('.webp') && !f.startsWith('glow-'));
for (const f of ready) copyFileSync('assets/plates-3d/' + f, DIR + f);
console.log(`${ready.length} finished 3D pictures copied over`);
if (process.argv[2]) await sharp({ create: { width: 1680, height: 200 * Math.ceil(tiles.length / 4), channels: 3, background: '#445' } }).composite(tiles.map((input, i) => ({ input, left: (i % 4) * 420, top: (i >> 2) * 200 }))).png().toFile(process.argv[2]);
