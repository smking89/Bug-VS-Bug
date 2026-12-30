// Turns dist/ into a small folder that runs from any address: relative paths, short file
// names, and only the sounds the battle plays today.   npm run build:web && node scripts/make-web-preview.mjs
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const out = process.argv[2] ?? join(root, 'web-preview');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'a'), { recursive: true });

const UNUSED = /^(ui_(?!open|close|confirm)|reveal|status|rank|merge_(?!disc|succ)|login|clan|chat|summon|token|tier|streak|purchase|match|level|equip|diamond|bomb|buff|debuff|armor|explosion|guardian_merge|upgrade|nectar_(?!collect|make)|lane_alert|enemy_spawn|guardian_spent|countdown_go|card_ready|nest_|score_|weather_thunder)/;
/** Exceptions: these are played. */
const PLAYED = /^(merge_(n|r|sr|ssr|ur)|equip_(weapon|armor)|armor_block|reveal_r|upgrade_material|match_found|match_point|score_up)$/;
const js = join(dist, '_expo/static/js/web');
let code = readFileSync(join(js, readdirSync(js).find((f) => f.endsWith('.js'))), 'utf8');
// The page may hold 512 files and the game has more, so the small ones travel together in a few
// scripts, each a table of names and contents. Large sheets stay files and load when needed.
const SMALL = 200_000, PER_PACK = 150;
const MIME = { mp3: 'audio/mpeg', wav: 'audio/wav', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };
const packs = { sounds: [], pictures: [], cards: [] };
const taken = new Map();
// The team coats are large and few players wear one, so each has files of its own that come when it is worn.
const COAT = /\/coats\/((?:glass|jelly)[\w-]*)\//, coats = {};
// The page may hold 256 MB in all, so only two of the coats are on it, and jelly, which is soft anyway, at three quarters of its size.
const SHOWN = ['glass-clear', 'jelly'], lighter = new Map();
for (const [, path, hash] of code.matchAll(/"\/(assets\/[^"]+\/coats\/jelly\/[^"]+?)\.([0-9a-f]{32})\.webp"/g)) {
  const from = sharp(join(dist, `${path}.${hash}.webp`)), { width } = await from.metadata();
  lighter.set(path, width > 1000 ? await from.resize(width * 0.75).webp({ quality: 60, alphaQuality: 30 }).toBuffer() : null);
}
code = code.replace(/"\/(assets\/[^"]+?)\.([0-9a-f]{32})\.(\w+)"/g, (_, path, hash, ext) => {
  const file = `${path}.${hash}.${ext}`;
  const base = path.split('/').pop();
  if (path.includes('/sfx/') && UNUSED.test(base) && !PLAYED.test(base)) return '""';
  let name = `${base}.${ext}`;
  if (taken.has(name) && taken.get(name) !== file) name = `${path.split('/').at(-2)}-${name}`;
  if (path.includes('/cards/')) name = `card-${path.split('/').at(-2)}-${base}.${ext}`;
  const coat = path.match(COAT)?.[1];
  if (coat && !SHOWN.includes(coat)) return '""';
  if (coat) name = `${coat}/${base}.${ext}`;
  const small = coat || MIME[ext] && !path.includes('/music/') && (path.includes('/sfx/') || statSync(join(dist, file)).size < SMALL);
  if (!taken.has(name)) {
    taken.set(name, file);
    if (small) (coat ? (coats[coat] ??= []) : packs[path.includes('/sfx/') ? 'sounds' : path.includes('/cards/') ? 'cards' : 'pictures']).push([name, `data:${MIME[ext]};base64,${(lighter.get(path) ?? readFileSync(join(dist, file))).toString('base64')}`]);
    else copyFileSync(join(dist, file), join(out, 'a', name));
  }
  return small ? `PACK[${JSON.stringify(name)}]` : `"./a/${name}"`;
});
const scripts = [];
for (const [kind, items] of Object.entries(packs)) for (let i = 0; i < items.length; i += PER_PACK) {
  const name = `${kind}-${i / PER_PACK + 1}.js`;
  scripts.push(name);
  writeFileSync(join(out, name), `addPack({\n${items.slice(i, i + PER_PACK).map(([k, v]) => `${JSON.stringify(k)}: "${v}"`).join(',\n')}\n});\n`);
}
const later = {};
for (const [coat, items] of Object.entries(coats)) for (let i = 0; i < items.length; i += 80) {
  const name = `coat-${coat}-${i / 80 + 1}.js`;
  (later[coat] ??= []).push(name);
  writeFileSync(join(out, name), `addPack({\n${items.slice(i, i + 80).map(([k, v]) => `${JSON.stringify(k)}: "${v}"`).join(',\n')}\n});\n`);
}
// Short blob addresses keep drawing fast; the contents themselves would be copied into every style.
const ADD_PACK = `<script>window.PACK = {}; window.PACK_RAW = {};
function addPack(items) {
  for (const [name, uri] of Object.entries(items)) {
    const [head, body] = uri.split(',');
    const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
    PACK[name] = URL.createObjectURL(new Blob([bytes], { type: head.slice(5, -7) }));
    if (head.startsWith('data:audio')) PACK_RAW[PACK[name]] = bytes;
  }
}
window.LATER = ${JSON.stringify(later)};
function loadPacks(name) {
  return Promise.all((window.LATER[name] || []).map((src) => new Promise((done, fail) => document.head.append(Object.assign(document.createElement('script'), { src: './' + src, onload: done, onerror: fail })))));
}</script>`;
writeFileSync(join(out, 'game.js'), code);
copyFileSync(join(dist, 'loading.jpg'), join(out, 'a/boot.jpg'));
writeFileSync(join(out, 'index.html'), readFileSync(join(dist, 'index.html'), 'utf8')
  .replace(/<script src="[^"]+" defer>/, `${ADD_PACK}${scripts.map((n) => `<script src="./${n}" defer></script>`).join('')}<script src="./game.js" defer>`)
  .replace('url(/loading.jpg)', 'url(./a/boot.jpg)')
  .replace(/<link rel="icon"[^>]*>/, '')
  .replace(/<title>.*<\/title>/, `<title>Bug VS Bug battle</title>
<meta name="claude:search" content="Playable lane tower defense game in the style of Plants vs. Zombies. The player places painted cartoon bugs on a five-lane lawn, spends Nectar, and holds off waves of flies and beetles, with Apex Guardians as the last defense. Has a 12-wave battle, an infinite mode, sound effects and animated enemies.">`));
console.log(`${readdirSync(join(out, 'a')).length + scripts.length + Object.values(later).flat().length + 2} files in ${out}: ${scripts.join(' ')}`);
