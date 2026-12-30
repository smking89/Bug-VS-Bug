// Brings in the whole-team skins (glass and jelly): node scripts/import-coats.mjs <art folder>
// Sheets come in at four fifths of their size. There are many, so finished ones are kept unless their painting is newer.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
const src = process.argv[2], root = join(import.meta.dirname, '..'), dest = join(root, 'assets/art/coats');
const manifest = JSON.parse(readFileSync(join(src, 'manifest.json'), 'utf8'));
const cracks = JSON.parse(readFileSync(join(src, 'gear/glass-cracks.json'), 'utf8')).bugs;
const attach = JSON.parse(readFileSync(join(src, 'gear/attach.json'), 'utf8')).bugs;
const COATS = ['glass-clear', 'glass-stained', 'glass-smoke', 'glass-prism', 'jelly'];
const ENDS = { idle: 0.8, attack: 0.8, death: 0.75 };
async function save(from, to, change) {
  const out = join(dest, to);
  if (!existsSync(out) || statSync(out).mtimeMs < statSync(join(src, from)).mtimeMs) {
    mkdirSync(dirname(out), { recursive: true });
    await change(sharp(join(src, from))).webp({ quality: 60, alphaQuality: 30, effort: 5 }).toFile(out);
  }
  return `require('../assets/art/coats/${to}')`;
}
const forms = readdirSync(join(src, 'skins', COATS[0])).filter((f) => f.endsWith('_idle.png')).map((f) => f.slice(0, -9)).sort();
let code = `// Written by scripts/import-coats.mjs. Do not edit by hand.
import type { Art, Strip } from './art';
import type { CoatId } from './game/shop';

/** Every bug in glass or jelly, by form ("spitter", "spitter-2"). Looked up only when a coat is worn. */
export const COAT_ART: Record<CoatId, () => Record<string, Art>> = {\n`;
for (const coat of COATS) {
  code += `  '${coat}': () => ({\n`;
  const rows = [];
  for (let i = 0; i < forms.length; i += 4) rows.push(...await Promise.all(forms.slice(i, i + 4).map(async (form) => {
    const dir = `skins/${coat}/${form}`;
    const parts = [`still: ${await save(`${dir}.png`, `${coat}/${form}.webp`, (s) => s.resize(320))}`];
    for (const [pose, k] of Object.entries(ENDS)) {
      const m = manifest[`${dir}_${pose}`];
      const sheet = await save(`${dir}_${pose}.png`, `${coat}/${form}_${pose}.webp`, (s) => s.resize(m.frameWidth * m.cols * k));
      parts.push(`${pose}: { sheet: ${sheet}, frames: ${m.frames}, fps: ${m.fps}, cols: ${m.cols}${['hit', 'muzzle', 'scale'].filter((x) => m[x] !== undefined).map((x) => `, ${x}: ${JSON.stringify(m[x])}`).join('')} }`);
    }
    return `    '${form}': { ${parts.join(', ')} },`;
  })));
  code += `${rows.join('\n')}\n  }),\n`;
  console.log(coat);
}
code += `};\nexport const COAT_ICON: Record<CoatId, number> = {\n${(await Promise.all(COATS.map(async (c) => `  '${c}': ${await save(`icons/skins/${c}.png`, `icon-${c}.webp`, (s) => s.resize(320))},`))).join('\n')}\n};
/** The cracks of a glass bug: three pictures, from few to many, pinned to its shell. For each frame: x, y and turn of the shell in degrees. */
export const CRACKS: Record<string, { strip: Strip; pivot: number[]; angle: number; idle: number[][]; attack: number[][] }> = {
${(await Promise.all(forms.map(async (f) => {
  const { pivot, angle } = cracks[f], shell = (pose) => JSON.stringify(attach[`units/${f}`].frames[pose].shell.map((p) => p.slice(0, 3)));
  return `  '${f}': { strip: { sheet: ${await save(`fx/glass-cracks/${f}.png`, `cracks/${f}.webp`, (s) => s)}, frames: 3, fps: 1, cols: 3 }, pivot: ${JSON.stringify(pivot)}, angle: ${angle}, idle: ${shell('idle')}, attack: ${shell('attack')} },`;
}))).join('\n')}
};
export const GLASS_CHIP: Strip = { sheet: ${await save('fx/glass-chip_play.png', 'glass-chip.webp', (s) => s)}, frames: 10, fps: 24, cols: 5 };
`;
writeFileSync(join(root, 'src/coats.generated.ts'), code);
