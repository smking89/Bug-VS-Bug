// Turns dist/ into a small folder that runs from any address: relative paths, short file
// names, and only the sounds the battle plays today.   npm run build:web && node scripts/make-web-preview.mjs
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const out = process.argv[2] ?? join(root, 'web-preview');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'a'), { recursive: true });

const UNUSED = /^(ui_(?!open|close|confirm)|reveal|status|rank|powerup_(?!auto|expire)|merge_(?!disc|succ)|login|clan|chat|summon|token|tier|streak|purchase|match|level|equip|diamond|boss|bomb|buff|debuff|armor|explosion|zombie|night|earthquake|guardian_merge|upgrade|nectar_(?!collect|make)|lane_alert|enemy_(buzz|spawn)|guardian_spent|countdown_go|card_ready|weather_thunder)/;
const js = join(dist, '_expo/static/js/web');
let code = readFileSync(join(js, readdirSync(js).find((f) => f.endsWith('.js'))), 'utf8');
const taken = new Map();
code = code.replace(/"\/(assets\/[^"]+?)\.([0-9a-f]{32})\.(\w+)"/g, (_, path, hash, ext) => {
  const file = `${path}.${hash}.${ext}`;
  const base = path.split('/').pop();
  if (path.includes('/sfx/') && UNUSED.test(base)) return '""';
  let name = `${base}.${ext}`;
  if (taken.has(name) && taken.get(name) !== file) name = `${path.split('/').at(-2)}-${name}`;
  taken.set(name, file);
  copyFileSync(join(dist, file), join(out, 'a', name));
  return `"./a/${name}"`;
});
writeFileSync(join(out, 'game.js'), code);
copyFileSync(join(dist, 'loading.jpg'), join(out, 'a/boot.jpg'));
writeFileSync(join(out, 'index.html'), readFileSync(join(dist, 'index.html'), 'utf8')
  .replace(/<script src="[^"]+" defer>/, '<script src="./game.js" defer>')
  .replace('url(/loading.jpg)', 'url(./a/boot.jpg)')
  .replace(/<link rel="icon"[^>]*>/, '')
  .replace(/<title>.*<\/title>/, `<title>Bug VS Bug battle</title>
<meta name="claude:search" content="Playable lane tower defense game in the style of Plants vs. Zombies. The player places painted cartoon bugs on a five-lane lawn, spends Nectar, and holds off waves of flies and beetles, with Apex Guardians as the last defense. Has a 12-wave battle, an infinite mode, sound effects and animated enemies.">`));
console.log(`${taken.size + 2} files in ${out}`);
