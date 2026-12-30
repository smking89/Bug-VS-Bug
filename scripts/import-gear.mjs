// Brings in the pictures of weapons and armor and where each bug holds them: node scripts/import-gear.mjs <art folder>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
const src = join(process.argv[2], 'gear'), root = join(import.meta.dirname, '..'), dest = join(root, 'assets/art/gear');
const MATERIALS = ['1-wood', '2-stone', '3-metal', '4-crystal', '5-diamond'];
const { bugs } = JSON.parse(readFileSync(join(src, 'attach.json'), 'utf8'));
mkdirSync(dest, { recursive: true });
let code = `// Written by scripts/import-gear.mjs. Do not edit by hand.
/** Each item's picture, and its height divided by its width. */
export const GEAR_ART: Record<string, { image: number; tall: number }> = {\n`;
for (const kind of ['cannon', 'dagger', 'lance', 'scythe', 'helmet', 'shell', 'shield']) for (const [i, m] of MATERIALS.entries()) {
  const from = join(src, `${kind}_${m}.png`), { width, height } = await sharp(from).metadata();
  await sharp(from).webp({ quality: 86, alphaQuality: 90 }).toFile(join(dest, `${kind}-${i + 1}.webp`));
  code += `  '${kind}-${i + 1}': { image: require('../assets/art/gear/${kind}-${i + 1}.webp'), tall: ${(height / width).toFixed(3)} },\n`;
}
code += `};
/** Where each bug carries things, frame by frame: x, y and width in thousandths of the frame, the angle in degrees. Kept as text and read when first needed. */
export const GEAR_AT: Record<string, string> = {\n`;
for (const [name, { frames }] of Object.entries(bugs)) {
  const small = {};
  for (const [pose, slots] of Object.entries(frames)) small[pose] = Object.fromEntries(Object.entries(slots).map(([s, list]) => [s, list.flatMap(([x, y, a, w]) => [Math.round(x * 1000), Math.round(y * 1000), Math.round(a), Math.round(w * 1000)])]));
  code += `  '${name.split('/')[1]}': '${JSON.stringify(small)}',\n`;
}
writeFileSync(join(root, 'src/gear.generated.ts'), `${code}};\n`);
console.log(`${Object.keys(bugs).length} bugs can carry gear`);
