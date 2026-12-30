// Pulls the art the battle uses out of the shared art folder and writes src/art.generated.ts.
// Run it again whenever the art changes:   node scripts/import-art.mjs /path/to/art
// Bugs may have animation strips next to them (fly_walk.png: frames in one row). Strips
// that exist are picked up by name; anything missing falls back to the still image.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import sharp from 'sharp';

const src = process.argv[2];
if (!src) throw new Error('Give the path of the art folder');
const root = join(import.meta.dirname, '..');
const dest = join(root, 'assets/art');

const UNITS = ['rhino-beetle', 'spitter', 'ant-swarm', 'web-weaver', 'glow-scorpion', 'thorn-cannon'];
const ENEMIES = ['fly', 'stag-beetle', 'armored-rhino'];
const GUARDIANS = ['gold', 'frost', 'moss', 'violet', 'magma'];
const SHOTS = ['spit', 'web', 'venom', 'thorn'];
const BURSTS = ['hit-star', 'web-trap', 'toxic-splat', 'explosion', 'dust'];
const UI = ['nectar', 'btn-green', 'btn-blue', 'btn-red', 'btn-pause', 'panel-dialog', 'panel-info', 'pill-resource', 'plaque-title', 'banner-victory', 'banner-defeat'];
const FPS = { idle: 8, walk: 10, attack: 16, death: 14, charge: 14, play: 20 };

let manifest = {};
for (const f of ['manifest.json', 'animations.json']) if (existsSync(join(src, f))) manifest = { ...manifest, ...JSON.parse(readFileSync(join(src, f), 'utf8')) };
/** Finds { frames, fps } for a strip wherever the manifest keeps it. */
const lookup = (node, name) => {
  if (!node || typeof node !== 'object') return;
  for (const [k, v] of Object.entries(node)) {
    if (basename(k, '.png') === name && v?.frames) return v;
    if (v && typeof v === 'object') { if (typeof v.file === 'string' && basename(v.file, '.png') === name && v.frames) return v; const hit = lookup(v, name); if (hit) return hit; }
  }
};

for (const d of ['units', 'enemies', 'guardians', 'fx', 'board', 'ui-art']) rmSync(join(dest, d), { recursive: true, force: true });
const missing = [];
async function take(file, { width, to = file, jpg } = {}) {
  const from = join(src, file);
  if (!existsSync(from)) { missing.push(file); return null; }
  const out = join(dest, to);
  mkdirSync(dirname(out), { recursive: true });
  if (jpg) await sharp(from).flatten({ background: '#6b4526' }).jpeg({ quality: 86 }).toFile(out);
  else if (width) await sharp(from).resize(width).png({ palette: true, quality: 95 }).toFile(out);
  else copyFileSync(from, out);
  return `require('../assets/art/${to}')`;
}
async function strip(file, pose) {
  if (!existsSync(join(src, file))) return null;
  const { width, height } = await sharp(join(src, file)).metadata();
  const info = lookup(manifest, basename(file, '.png'));
  const frames = info?.frames ?? Math.round(width / height);
  return `{ sheet: ${await take(file)}, frames: ${frames}, fps: ${info?.fps ?? FPS[pose]} }`;
}
async function body(dir, name, poses, extra = {}) {
  const parts = [`still: ${await take(`${dir}/${name}.png`)}`];
  for (const [k, f] of Object.entries(extra)) if (existsSync(join(src, f))) parts.push(`${k}: ${await take(f)}`);
  for (const p of poses) { const s = await strip(`${dir}/${name}_${p}.png`, p); if (s) parts.push(`${p}: ${s}`); }
  return `  '${name}': {\n    ${parts.join(',\n    ')},\n  },`;
}
const table = async (names, fn) => (await Promise.all(names.map(fn))).join('\n');

const code = `// Written by scripts/import-art.mjs. Do not edit by hand.
import type { Art, Strip } from './art';
import type { EnemyId, GuardianId, ShotId, UnitId } from './game/data';

export const UNIT_ART: Record<UnitId, Art> = {
${await table(UNITS, (n) => body('units', n, ['idle', 'attack', 'death']))}
};
export const ENEMY_ART: Record<EnemyId, Art> = {
${await table(ENEMIES, (n) => body('enemies', n, ['walk', 'attack', 'death']))}
};
export const GUARDIAN_ART: Record<GuardianId, Art> = {
${await table(GUARDIANS, (n) => body('guardians', n, ['idle', 'charge'], { running: `guardians/${n}-charging.png` }))}
};
export const SHOT_ART: Record<ShotId, number> = {
${await table(SHOTS, async (n) => `  ${n}: ${await take(`fx/${n}.png`)},`)}
};
export const BURST_ART: Record<'${BURSTS.join("' | '")}', Strip> = {
${await table(BURSTS, async (n) => `  '${n}': ${await strip(`fx/${n}_play.png`, 'play')},`)}
};
export const SKIN = {
${await table(UI, async (n) => `  '${n}': ${await take(`ui/${n}.png`, { width: n === 'nectar' ? 128 : 640, to: `ui-art/${n}.png` })},`)}
  background: ${await take('board/background.jpg')},
  lawn: ${await take('board/lawn.png', { jpg: true, to: 'board/lawn.jpg' })},
};
`;
writeFileSync(join(root, 'src/art.generated.ts'), code);
if (missing.length) { console.error('Missing:', missing.join(', ')); process.exitCode = 1; }
const count = (code.match(/sheet:/g) ?? []).length;
console.log(`Imported. ${count} animation strips found.`);
