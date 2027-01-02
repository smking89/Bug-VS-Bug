// Pulls the art the battle uses out of the shared art folder and writes src/art.generated.ts.
// Run it again whenever the art changes:   node scripts/import-art.mjs /path/to/art
// Bugs may have animation strips next to them (fly_walk.png: frames in one row). Strips
// that exist are picked up by name; anything missing falls back to the still image.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import sharp from 'sharp';
import { star, blades, debris, fullestFrame, grave, gust, dryGrass, heldGround, logoGreen, plainLawn } from './stand-ins.mjs';

const src = process.argv[2];
if (!src) throw new Error('Give the path of the art folder');
const root = join(import.meta.dirname, '..');
const dest = join(root, 'assets/art');

const BUGS = JSON.parse(readFileSync(join(root, 'src/data/bugs.json'), 'utf8'));
/** Bugs come from the data file. New ones borrow pictures until their own are in the art folder. */
const drawn = (dir) => (id) => existsSync(join(src, dir, `${id}.png`));
const UNPAINTED = [['units', 'units'], ['hybrids', 'hybrids']].flatMap(([k, d]) => Object.keys(BUGS[k]).filter((id) => !drawn(d)(id)));
writeFileSync(join(root, 'src/painted.generated.ts'), `// Written by scripts/import-art.mjs: bugs whose own pictures are still to come.\nexport const UNPAINTED: string[] = [${UNPAINTED.map((n) => `'${n}'`).join(', ')}];\n`);
const UNITS = Object.keys(BUGS.units).filter(drawn('units'));
const HYBRIDS = Object.keys(BUGS.hybrids).filter(drawn('hybrids'));
const ENEMIES = ['fly', 'crimson-hornet', 'stag-beetle', 'shield-termite', 'black-widow', 'armored-rhino', 'spring-flea', 'spike-locust', 'tin-roach', 'blood-tick', 'gnat', 'mite', 'skater', 'boss-hornet-queen', 'boss-tyrant', 'boss-goliath-stag'];
/** Enemies that wear another's pictures until their own are painted. */
const BORROWED = { 'boss-goliath-stag': 'stag-beetle' };
const TYPES = ['grassland', 'desert', 'snow', 'forest', 'swamp', 'volcanic', 'water', 'electric', 'earth', 'metal', 'toxic', 'wind'];
const WEATHER = ['clear', 'rain', 'sandstorm', 'blizzard', 'heatwave', 'thunderstorm', 'fog', 'toxic-rain'];
// Layers drawn over the lawn, as [file, sideways speed, falling speed, opacity]. Speeds are layers per second.
const SKY = {
  clear: [], rain: [['rain', -0.25, 1.6, 0.8]], sandstorm: [['sand', -0.5, 0, 0.4]],
  blizzard: [['snow-far', -0.15, 0.25, 0.9], ['snow-near', -0.3, 0.5, 1]], heatwave: [['heat-haze', 0.03, -0.05, 0.3], ['embers', 0.05, -0.15, 1]],
  thunderstorm: [['storm-dark', -0.05, 0, 0.55], ['rain', -0.4, 1.9, 0.8]], fog: [['fog', -0.04, 0, 0.5]], 'toxic-rain': [['toxic-rain', -0.15, 1.3, 0.9]],
};
/** Shop effects and the painted burst each one uses. Keep in step with EFFECTS in src/game/shop.ts. */
const EFFECTS = { frost: 'impact-frost-moth', lightning: 'impact-volt-dragonfly', crystal: 'impact-crystal-scorpion', magma: 'impact-magma-beetle', toxic: 'impact-toxic-caterpillar', tide: 'impact-tide-strider' };
const GUARDIANS = ['gold', 'frost', 'moss', 'violet', 'magma', 'steel', 'gale', 'tide', 'venom', 'dune', 'crimson', 'glacier', 'storm', 'diamond'];
const SHOOTERS = ['spitter', 'web-weaver', 'glow-scorpion', 'thorn-cannon', 'scorpwasp', 'voltwasp', 'crystal-scorpion', 'venom-tanker', 'twin-bombard', 'leaf-archer', 'needle-mosquito', 'frost-moth', 'volt-dragonfly', 'stick-sniper', 'boulder-dung', 'tide-strider',
  'leafhopper-scout', 'mirage-scarab', 'blight-roach', 'lantern-beetle', 'frostbite-weevil', 'static-cricket', 'solstice-cicada', 'whirlwind-lacewing', 'eclipse-moth', 'sunburst-wasp', 'acid-bombardier', 'storm-termite-queen', 'solaris-monarch', 'tempest-archon', 'crystalline-behemoth', 'cataclysm-worm', 'dunehood-cobra', 'dewdart-frog'];
const HITTERS = ['rhino-beetle', 'ant-swarm', 'slash', 'magma-beetle', 'steel-stag', 'blade-mantis', 'blade-centipede', 'dune-antlion', 'digger-cricket', 'bombardier', 'gale-cicada', 'toxic-caterpillar', 'ladybug-medic',
  'glow-grub', 'pebble-pillbug', 'cinder-flea', 'trapdoor-spider', 'mire-leech', 'permafrost-earwig', 'glacier-mammoth', 'mantis-sovereign', 'jadehorn', 'emberfang', 'mirejaw', 'bristleback-tarantula', 'thunderclub-shrimp'];
/** A few pictures are shared: their line in the manifest names another's file. */
const SHARED = JSON.parse(readFileSync(join(src, 'manifest.json'), 'utf8'));
const fileOf = (file) => (existsSync(join(src, file)) ? file : SHARED[file.replace('.png', '')]?.file ?? file);
const BURSTS = [
  ...SHOOTERS.flatMap((id) => [`muzzle-${id}`, `impact-${id}`]), ...HITTERS.map((id) => `impact-${id}`), 'muzzle-bombardier', 'impact-termite-soldier',
  'explosion-small', 'explosion-big', 'death-enemy', 'death-unit', 'evolve', 'land', 'dust', 'merge-vortex', 'merge-n', 'merge-r', 'merge-sr', 'merge-ssr', 'merge-ur', 'zombie-rise', 'brain-pop', 'earthquake', 'radial-burst', 'boss-call', 'mutiny-take', 'guardian-roar',
].filter((n) => existsSync(join(src, fileOf(`fx/${n}_play.png`))));
// Each piece is painted to the shape it is shown at. The second name is used until the first exists.
const UI = {
  nectar: 'nectar',
  'btn-wide-green': 'btn-green', 'btn-wide-red': 'btn-red', 'btn-wide-blue': 'btn-blue',
  'btn-ready-green': 'btn-green', 'btn-ready-red': 'btn-red', 'btn-small-red': 'btn-red',
  'btn-pause': 'btn-pause', 'btn-bag': 'btn-pause', 'btn-settings': 'btn-pause', 'btn-shop': 'btn-pause', 'btn-team': 'btn-pause',
  'team-slot': 'bug-card', 'team-slot-empty': 'bug-card', tab: 'btn-blue', 'tab-selected': 'btn-green', 'btn-sound-on': null, 'btn-sound-off': null,
  'panel-info': 'panel-info', 'panel-dialog': 'panel-dialog', 'panel-menu': 'panel-info',
  'plaque-title': 'plaque-title', 'pill-resource': 'pill-resource',
  'bug-card': 'panel-info', 'bug-card-selected': 'panel-info',
  'speech-bubble': 'panel-info', 'panel-shop-card': 'panel-info', 'name-entry': 'panel-dialog', 'name-plate': 'panel-info', lock: 'btn-square',
  'text-field': null, 'banner-victory': 'banner-victory', 'banner-defeat': 'banner-defeat',
};
const WORDS = ['training', 'cards', 'settings', 'campaign', 'play-again', 'resume', 'restart', 'quit', 'menu', 'battle', 'infinite-war', 'ready', 'fight', 'paused', 'victory', 'defeat', 'apex-guardian', 'team', 'shop', 'inventory', 'zombie-mode', 'earthquake'];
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

for (const d of ['units', 'enemies', 'guardians', 'fx', 'board', 'ui-art', 'hybrids', 'icons', 'weather-fx', 'cards', 'skins', 'brand']) rmSync(join(dest, d), { recursive: true, force: true });
const missing = [];
const waiting = [];
// Paintings are saved as WebP: a third of the size of PNG, and every target can show it.
const WEBP = { quality: 90, alphaQuality: 95, effort: 5 };
const taken = new Map();
/** Copies one picture in, once, however often it is asked for. */
const share = (file, opts) => { const k = opts?.to ?? file; if (!taken.has(k)) taken.set(k, take(file, opts)); return taken.get(k); };
/** Pieces made taller for thumbs and larger words: [height gained, the part that gives it, how evenly]. Horns and corners keep their shape. */
const TALLER = { 'ui/btn-wide': [0.32, 0.36, 0.74], 'ui/bug-card': [0.26, 0.765, 0.885], 'ui/panel-dialog': [0.16, 0.42, 0.72] };
async function tall(from, [gain, a, b]) {
  const { data, info: { width: w, height: h } } = await sharp(from).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const H = Math.round(h * (1 + gain)), out = Buffer.alloc(w * H * 4), y0 = a * h, y1 = b * h, extra = H - h, span = y1 - y0;
  // A row's place in the taller picture; the stretch swells smoothly towards the middle of the part.
  const to = (y) => y + extra * (y <= y0 ? 0 : y >= y1 ? 1 : ((t) => t - Math.sin(2 * Math.PI * t) / (2 * Math.PI))((y - y0) / span));
  for (let Y = 0, y = 0; Y < H; Y++) {
    while (y < h - 1.001 && to(y + 0.02) < Y) y += 0.02;
    const r = Math.floor(y), f = y - r, i = r * w * 4, j = Math.min(h - 1, r + 1) * w * 4, o = Y * w * 4;
    for (let x = 0; x < w; x++) {
      const p = data[i + x * 4 + 3] * (1 - f), q = data[j + x * 4 + 3] * f, s = p + q || 1;
      for (let c = 0; c < 3; c++) out[o + x * 4 + c] = (data[i + x * 4 + c] * p + data[j + x * 4 + c] * q) / s;
      out[o + x * 4 + 3] = p + q;
    }
  }
  return sharp(out, { raw: { width: w, height: H, channels: 4 } }).png().toBuffer();
}
async function take(file, { width, to = file.replace(/\.png$/, '.webp'), jpg } = {}) {
  const from = join(src, file);
  if (!existsSync(from)) { missing.push(file); return null; }
  const out = join(dest, to);
  mkdirSync(dirname(out), { recursive: true });
  // The player's team is green now; these were painted when it was blue.
  if (/flag-blue|scoreboard-plate/.test(file)) await (await logoGreen(from, Math.min(width ?? 9999, (await sharp(from).metadata()).width))).webp(WEBP).toFile(out);
  else if (jpg) await sharp(from).flatten({ background: '#6b4526' }).jpeg({ quality: 86 }).toFile(out);
  else if (to.endsWith('.webp')) {
    const more = Object.entries(TALLER).find(([k]) => file.startsWith(k))?.[1], pic = sharp(more ? await tall(from, more) : from).resize({ width, withoutEnlargement: true });
    // Frames, words and buttons are large and still: a light sharpening after the resize keeps their edges crisp.
    await (file.startsWith('ui/') ? pic.sharpen({ sigma: 0.9, m1: 0.6, m2: 1.6 }) : pic).webp(WEBP).toFile(out);
  }
  else copyFileSync(from, out);
  return `require('../assets/art/${to}')`;
}
/** The painted part of every frame, as left, top, right, bottom in 255ths, so the empty rest is never drawn. */
async function trimOf(from, cols, frames, width, height) {
  const { data } = await sharp(from).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  const w = width / cols, h = height / Math.ceil(frames / cols), out = [];
  for (let i = 0; i < frames; i++) {
    const x0 = Math.round((i % cols) * w), y0 = Math.round(Math.floor(i / cols) * h);
    let l = w, t = h, r = 0, b = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y0 + y) * width + x0 + x] > 5) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
    out.push(...(r < l ? [0, 0, 1, 1] : [Math.floor((l / w) * 255), Math.floor((t / h) * 255), Math.ceil(((r + 1) / w) * 255), Math.ceil(((b + 1) / h) * 255)]));
  }
  return JSON.stringify(out);
}
async function strip(name, pose) {
  const file = fileOf(name);
  if (!existsSync(join(src, file))) return null;
  const { width, height } = await sharp(join(src, file)).metadata();
  const info = lookup(manifest, basename(file, '.png'));
  const frames = info?.frames ?? Math.round(width / height);
  const extra = ['cols', 'hit', 'muzzle', 'scale'].filter((k) => info?.[k] !== undefined && !(k === 'scale' && info[k] === 1)).map((k) => `, ${k}: ${JSON.stringify(info[k])}`).join('');
  return `{ sheet: ${await share(file)}, frames: ${frames}, fps: ${info?.fps ?? FPS[pose]}${extra}${dirname(file).startsWith('ui') || dirname(file).startsWith('icons') || dirname(file).startsWith('brand') ? '' : `, trim: ${await trimOf(join(src, file), info?.cols ?? frames, frames, width, height)}`} }`;
}
async function body(dir, name, poses, extra = {}) {
  const parts = [`still: ${await take(`${dir}/${name}.png`, { width: 512 })}`];
  for (const [k, f] of Object.entries(extra)) if (existsSync(join(src, f))) parts.push(`${k}: ${await take(f, { width: 320 })}`);
  for (const p of poses) { const s = await strip(`${dir}/${name}_${p}.png`, p); if (s) parts.push(`${p}: ${s}`); }
  return `  '${name}': {\n    ${parts.join(',\n    ')},\n  },`;
}
async function starArt(k) {
  if (existsSync(join(src, `ui/star-${k}.png`))) return take(`ui/star-${k}.png`, { width: 192, to: `ui-art/star-${k}.webp` });
  waiting.push(`star-${k}`);
  mkdirSync(join(dest, 'ui-art'), { recursive: true });
  await star(k, join(dest, `ui-art/star-${k}.webp`));
  return `require('../assets/art/ui-art/star-${k}.webp')`;
}
async function stages(dir, name, count) {
  const forms = [];
  for (let i = 1; i <= count; i++) {
    const file = i === 1 ? name : `${name}-${i}`;
    if (!existsSync(join(src, dir, `${file}.png`))) { waiting.push(file); break; }
    forms.push((await body(dir, file, ['idle', 'attack', 'death'])).replace(/^\s*'[^']+': /, '').replace(/,$/, ''));
  }
  return `  '${name}': [${forms.join(', ')}],`;
}
const RARITY = ['N', 'R', 'SR', 'SSR', 'UR'];
/** The character cards, common ones first, with evolved forms after their first form. */
async function cards() {
  const file = join(src, 'cards/cards.json');
  if (!existsSync(file)) return '';
  const all = Object.values(JSON.parse(readFileSync(file, 'utf8'))).map((c, i) => ({ ...c, i, id: basename(c.file, '.png').replace(/-[23]$/, '') }));
  all.sort((a, b) => RARITY.indexOf(a.rarity) - RARITY.indexOf(b.rarity) || a.i - b.i);
  const { cards: layered } = JSON.parse(readFileSync(join(src, 'cards/layers.json'), 'utf8'));
  const layer = async ({ layer: k, file: f, rect, clip }) => {
    const name = basename(f).replace(/\.\w+$/, '');
    const image = k === 'scene' ? await share(f, { width: 492, to: `cards/scene/${name}.webp` })
      : k === 'badge' ? await share(f, { width: 96, to: `icons/types/${name}.webp` })
      : await share(f, k === 'bug' ? { width: 512, to: `cards/bug/${name}.webp` } : {});
    return `{ k: '${k}', image: ${image}, r: [${rect}]${clip ? `, clip: [${clip}]` : ''} }`;
  };
  return (await Promise.all(all.map(async (c) => {
    const image = await take(c.file, { width: 480, to: c.file.replace('.png', '.webp') });
    return image && `  { id: '${c.id}', kind: '${c.kind}', name: ${JSON.stringify(c.name)}, rarity: '${c.rarity}', types: ${JSON.stringify(c.types)}, stage: ${c.stage}, image: ${image},\n    layers: [${(await Promise.all(layered[c.file.replace('.png', '')].map(layer))).join(', ')}] },`;
  }))).filter(Boolean).join('\n');
}
const table = async (names, fn) => (await Promise.all(names.map(fn))).join('\n');

const code = `// Written by scripts/import-art.mjs. Do not edit by hand.
import type { Art, Strip } from './art';
import type { BugId, EnemyId, GuardianId, PowerId } from './game/data';
import type { BoardId, EffectId, SkinId } from './game/shop';
import type { Habitat, Weather } from './game/types';

/** One entry per evolution stage that has been painted. */
export const BUG_ART = {
${await table(UNITS, (n) => stages('units', n, 3))}
${await table(HYBRIDS, (n) => stages('hybrids', n, 2))}
};
export const TYPE_ICON: Record<Habitat, number> = {
${await table(TYPES, async (n) => `  ${n}: ${await share(`icons/types/${n}.png`, { width: 96 })},`)}
};
export const WEATHER_ICON: Record<Weather, number> = {
${await table(WEATHER, async (n) => `  '${n}': ${await take(`icons/weather/${n}.png`, { width: 128 })},`)}
};
export const SKY: Record<Weather, { sheet: number; dx: number; dy: number; opacity: number }[]> = {
${await table(WEATHER, async (n) => `  '${n}': [${(await Promise.all(SKY[n].map(async ([f, dx, dy, o]) => `{ sheet: ${await share(`weather-fx/${f}.png`, { width: 768 })}, dx: ${dx}, dy: ${dy}, opacity: ${o} }`))).join(', ')}],`)}
};
/** Skins for a bug's first form. */
export const SKIN_ART: Record<SkinId, Art> = {
${await table(['spitter-samurai', 'spitter-cyber', 'rhino-knight', 'rhino-pirate', 'weaver-pumpkin', 'weaver-holiday', 'scorpion-pharaoh', 'scorpion-galaxy', 'thorn-cowboy', 'ant-legion', 'mantis-ninja', 'mantis-blossom', 'glow-grub-neon-slime', 'pebble-pillbug-runic-boulder', 'dewdrop-aphid-golden-honeydew', 'cinder-flea-molten-ember', 'leafhopper-scout-cyber-camo', 'mirage-scarab-pharaoh-gold', 'blight-roach-biohazard-hazmat', 'lantern-beetle-astral-beacon', 'frostbite-weevil-glacial-crystal', 'static-cricket-tesla-coil', 'trapdoor-spider-obsidian-vault', 'solstice-cicada-solar-flare', 'mire-leech-crimson-abyss', 'whirlwind-lacewing-tempest-gale', 'permafrost-earwig-aurora-frost', 'eclipse-moth-blood-moon', 'sunburst-wasp-radiant-valkyrie', 'acid-bombardier-plasma-reactor', 'glacier-mammoth-yeti-titan', 'storm-termite-queen-lightning-empress', 'mantis-sovereign-shogun-mecha', 'solaris-monarch-cosmic-phoenix', 'cataclysm-worm-void-leviathan', 'tempest-archon-zeus-overlord', 'crystalline-behemoth-prism-inferno'], (n) => body('skins', n, ['idle', 'attack', 'death']))}
};
/** Buttons and banners put together from layers, some of them moving. Places are x, y, width, height in a picture of that size. */
export const LIVE = {
${await (async () => {
  const { items } = JSON.parse(readFileSync(join(src, 'ui/live.json'), 'utf8'));
  return table(['mode-campaign', 'mode-battle', 'mode-infinite', 'mode-team-deathmatch', 'mode-zombie', 'scoreboard', 'team-banner-blue', 'team-banner-red', 'team-banner-blue-wins', 'team-banner-red-wins'], async (n) => {
    const layers = await Promise.all(items[n].layers.map(async (l) => (l.file ? `{ image: ${await share(l.file, { width: Math.round(l.rect[2] * 0.7) })}, r: [${l.rect}] }` : `{ strip: ${await strip(`${l.sheet}.png`, 'idle')}, r: [${l.rect}]${l.flip ? ', flip: true' : ''} }`)));
    return `  '${n}': { size: [${items[n].size}], layers: [\n    ${layers.join(',\n    ')},\n  ] },`;
  });
})()}
} satisfies Record<string, { size: number[]; layers: LiveLayer[] }>;
export interface LiveLayer { image?: number; strip?: Strip; r: number[]; flip?: boolean }
/** Icons that move. Drawn only where a few are in view. */
export const ICON_LIVE = {
${await table(WEATHER, async (n) => `  'weather-${n}': ${await strip(`icons/live/weather-${n}_play.png`, 'play')},`)}
${await table(['auto-merge', 'all-directions', 'earthquake', 'mutiny', 'nectar-rush', 'shockwave'].flatMap((n) => [1, 2, 3].map((t) => `${n}-${t}`)).concat('nuke-1'), async (n) => `  '${n}': ${await strip(`icons/live/powerups-${n === 'nuke-1' ? 'nuke' : n}_play.png`, 'play')},`)}
};
/** How well a campaign level went. */
export const STAR = { full: ${await starArt('full')}, empty: ${await starArt('empty')} };
export const COIN = ${await take('icons/coin.png', { width: 128 })};
/** One icon per tier. */
export const POWER_ICON: Record<PowerId, [number, number, number]> = {
${await table(['auto-merge', 'all-directions', 'earthquake', 'mutiny', 'nectar-rush', 'shockwave', 'nuke', 'wizard'], async (n) => `  '${n}': [${(await Promise.all([1, 2, 3].map((t) => take(`icons/powerups/${n === 'nuke' ? n : n === 'wizard' ? (existsSync(join(src, 'icons/powerups/wizard.png')) ? n : 'nuke') : `${n}-${t}`}.png`, { width: 160 })))).join(', ')}],`)}
};
export const GALE_WIND = ${await strip('fx/shockwave_play.png', 'play')};
export const NUKE_ART = { drop: ${await strip('fx/nuke-drop.png', 'play')}, blast: ${await strip('fx/nuke-blast_play.png', 'play')}, scorch: ${await take('fx/nuke-scorch.png', { width: 1350 })} };
export const MUTINY_MARK = ${await take('fx/mutiny-mark.png', { width: 128 })};
export const GROUND_CRACK = ${await take('fx/ground-crack.png', { width: 1200 })};
export const ENEMY_ART: Record<EnemyId, Art> = {
${await table(ENEMIES, async (n) => {
  if (!BORROWED[n] || existsSync(join(src, `enemies/${n}.png`))) return body('enemies', n, ['walk', 'attack', 'death', 'charge']);
  waiting.push(n);
  return (await body('enemies', BORROWED[n], ['walk', 'attack', 'death'])).replace(`'${BORROWED[n]}'`, `'${n}'`);
})}
};
/** Risen bugs, wild ones and the player's. All face left. */
export const ZOMBIE_ART: Partial<Record<EnemyId | BugId, Art>> = {
${await table([...ENEMIES, ...UNITS].filter((n) => existsSync(join(src, `enemies/zombie-${n}.png`))), async (n) => (await body('enemies', `zombie-${n}`, ['walk', 'attack', 'death'])).replace("'zombie-", "'"))}
};
export const GRAVE = ${await (async () => { await grave(join(dest, 'fx/grave.webp')); return "require('../assets/art/fx/grave.webp')"; })()};
export const FIREFLIES = ${await take('weather-fx/fireflies.png', { width: 768 })};
export const GUARDIAN_ART: Record<GuardianId, Art> = {
${await table(GUARDIANS, (n) => body('guardians', n, ['idle', 'charge'], { running: `guardians/${n}-charging.png` }))}
};
/** The soldier a termite queen sends out, and the spider under its lid. */
export const SOLDIER_ART: Art = (({
${await body('units', 'termite-soldier', ['idle', 'walk', 'attack', 'death'])}
}) as Record<string, Art>)['termite-soldier'];
export const LID = ${await take('units/trapdoor-spider-hidden.png', { width: 512 })};
/** Every shooter has its own shot. */
export const SHOT_ART: Partial<Record<BugId, number>> = {
${await table(SHOOTERS.filter((n) => existsSync(join(src, `fx/shot-${n}.png`))), async (n) => `  '${n}': ${await take(`fx/shot-${n}.png`, { width: 192 })},`)}
};
export const BURST_ART: Record<'${BURSTS.join("' | '")}', Strip> = {
${await table(BURSTS, async (n) => `  '${n}': ${await strip(`fx/${n}_play.png`, 'play')},`)}
};
export const SKIN = {
${await table(Object.entries(UI), async ([n, old]) => {
  const name = existsSync(join(src, `ui/${n}.png`)) ? n : old;
  if (name !== n) waiting.push(n);
  return `  '${n}': ${name ? await take(`ui/${name}.png`, { width: { nectar: 128, lock: 192, 'name-entry': 1240, 'panel-dialog': 1440, 'plaque-title': 1200, 'loading-bar': 1500, 'panel-info': 1000, 'speech-bubble': 1400 }[n] ?? (n.startsWith('btn-wide') ? 900 : 720), to: `ui-art/${n}.webp` }) : null},`;
})}
  background: ${await take('board/background.jpg')},
  night: ${await take('board/background-night.jpg')},
};
/** The lawn when nobody holds it (dry), when we do (called blue, shown in the logo's green), and when the enemy does. Exactly aligned. */
export const LAWN = {
${await table(Object.entries({ green: 'lawn', blue: 'lawn-blue-2', red: 'lawn-red-2' }), async ([k, f]) => {
  mkdirSync(join(dest, 'board'), { recursive: true });
  const out = join(dest, `board/${f}.jpg`), from = join(src, `board/${f}.png`);
  if (k === 'red') await plainLawn(from, out);
  else await (k === 'blue' ? await logoGreen(from, 1800, 0.92) : await dryGrass(from, 1800)).removeAlpha().jpeg({ quality: 86 }).toFile(out);
  return `  ${k}: require('../assets/art/board/${f}.jpg'),`;
})}
};
/** Strips of blades that sway over the lawn. */
export const BLADES = {
${await table(['green', 'blue', 'red'], async (k) => {
  const f = `fx/grass-blades-${k}.png`;
  if (existsSync(join(src, f)) && k !== 'red') {
    mkdirSync(join(dest, 'fx'), { recursive: true });
    const out = f.replace('.png', '.webp');
    await (k === 'blue' ? await logoGreen(join(src, f), 1024, 0.92) : await dryGrass(join(src, f), 1024)).webp({ quality: 86, alphaQuality: 90 }).toFile(join(dest, out));
    return `  ${k}: require('../assets/art/${out}'),`;
  }
  if (existsSync(join(src, f))) return `  ${k}: ${await take(f, { width: 1024 })},`;
  waiting.push(`grass-blades-${k}`);
  mkdirSync(join(dest, 'fx'), { recursive: true });
  await blades(k, join(dest, f));
  return `  ${k}: require('../assets/art/${f}'),`;
})}
};
/** Boards from the shop: the ground as it is, as we hold it and as the enemy holds it, what grows on it, and the view behind. */
export const BOARD_ART: Record<BoardId, { /** For the shop. */ small: number; free: number; blue: number; red: number; blades: number | null; background: number | null }> = {
${await table(Object.entries({ autumn: [18, 1.1, 1.25], desert: [38, 0.75, 1.5], forge: null, snow: [195, 0.5, 2], swamp: [150, 0.6, 0.8], volcanic: [5, 1.2, 0.9], neon: null, crystal: null, candy: null, jelly: null, glass: null }), async ([k, grass]) => {
  mkdirSync(join(dest, 'board'), { recursive: true });
  const at = (f) => `require('../assets/art/board/${f}')`;
  const free = join(src, `board/lawn-${k}.png`);
  await sharp(free).removeAlpha().resize(1800).jpeg({ quality: 82 }).toFile(join(dest, `board/lawn-${k}.jpg`));
  await sharp(free).removeAlpha().resize(520).jpeg({ quality: 84 }).toFile(join(dest, `board/small-${k}.jpg`));
  for (const side of ['blue', 'red']) {
    const painted = join(src, `board/lawn-${k}-${side}-2.png`), out = join(dest, `board/lawn-${k}-${side}.jpg`);
    if (existsSync(painted) && side === 'blue') await (await logoGreen(painted, 1500, { autumn: 1.3, forge: 1.3, swamp: 1.35, volcanic: 1.3, glass: 1.25, neon: 1.15, jelly: 1.1, snow: 0.86, candy: 0.92 }[k] ?? 1)).removeAlpha().jpeg({ quality: 82 }).toFile(out);
    else if (existsSync(painted)) await sharp(painted).removeAlpha().resize(1500).jpeg({ quality: 82 }).toFile(out);
    else await heldGround(free, side, out);
  }
  let blades = 'null';
  const own = join(src, `fx/grass-blades-${k}.png`);
  if (existsSync(own)) blades = await take(`fx/grass-blades-${k}.png`, { width: 1024 });
  else if (grass) {
    await sharp(join(src, 'fx/grass-blades-green.png')).resize(1024).modulate({ hue: (grass[0] - 105 + 360) % 360, saturation: grass[1], brightness: grass[2] }).webp({ quality: 86, alphaQuality: 90 }).toFile(join(dest, `fx/grass-blades-${k}.webp`));
    blades = `require('../assets/art/fx/grass-blades-${k}.webp')`;
  }
  const view = `board/background-${k}.jpg`;
  return `  ${k}: { small: ${at(`small-${k}.jpg`)}, free: ${at(`lawn-${k}.jpg`)}, blue: ${at(`lawn-${k}-blue.jpg`)}, red: ${at(`lawn-${k}-red.jpg`)}, blades: ${blades}, background: ${existsSync(join(src, view)) ? await take(view) : 'null'} },`;
})}
};
/** Pictures in the shop for the effects: the fullest frame of each. */
export const EFFECT_ICON: Record<EffectId, number> = {
${await table(Object.entries(EFFECTS), async ([k, f]) => {
  mkdirSync(join(dest, 'icons/skins'), { recursive: true });
  const own = join(src, `icons/skins/${k}.png`), out = join(dest, `icons/skins/${k}.webp`);
  if (existsSync(own)) await sharp(own).resize(320).webp(WEBP).toFile(out); else await fullestFrame(join(src, `fx/${f}_play.png`), out);
  return `  ${k}: require('../assets/art/icons/skins/${k}.webp'),`;
})}
};
/** Single pieces that fly off bugs, eight to a sheet. */
export const DEBRIS = {
${await table(Object.entries({ gold: 'chitin-shards', red: 'crimson-shards' }), async ([k, f]) => {
  await debris(join(src, `fx/${f}.png`), join(dest, `fx/debris-${k}.png`));
  return `  ${k}: { sheet: require('../assets/art/fx/debris-${k}.png'), frames: 8, fps: 1, cols: 4 },`;
})}
};
/** The dung beetle's ball by itself, cut from its shot, so it can turn as it rolls. */
export const BOULDER = ${await (async () => {
  const { data, info } = await sharp(join(src, 'fx/shot-boulder-dung.png')).resize(512, 512).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // The ball is the round end of the picture: its right edge, and as tall as it is wide.
  let right = 0; for (let i = 0; i < 512 * 512; i++) if (data[i * 4 + 3] > 128) right = Math.max(right, i % 512);
  const rows = [...Array(512).keys()].filter((y) => data[(y * 512 + right - 110) * 4 + 3] > 200);
  const r = (rows.at(-1) - rows[0]) / 2 - 2, cy = (rows.at(-1) + rows[0]) / 2, cx = right - r - 1;
  for (let i = 0; i < 512 * 512; i++) if (Math.hypot(i % 512 - cx, ((i / 512) | 0) - cy) > r) data[i * 4 + 3] = 0;
  await sharp(data, { raw: info }).extract({ left: Math.round(cx - r), top: Math.round(cy - r), width: Math.round(r * 2), height: Math.round(r * 2) }).webp(WEBP).toFile(join(dest, 'fx/boulder.webp'));
  return "require('../assets/art/fx/boulder.webp')";
})()};
/** The dung beetle rolling out the lawn: bare ground, the roll of grass, and the beetle that pushes it. */
export const DIRT = ${await take('board/dirt.jpg')};
export const SOD = ${await strip('fx/lawn-roll_play.png', 'play')};
export const PUSHER = ${await strip('units/boulder-dung_push.png', 'play')};
/** The loading bar, with its measures in the pixels of the painting. */
export const LOADING_BAR = { frame: ${await take('ui/loading-bar.png', { width: 1200, to: 'ui-art/loading-bar.webp' })}, grass: ${await take('ui/loading-bar-grass.png', { width: 1200, to: 'ui-art/loading-bar-grass.webp' })}, ...${JSON.stringify((({ size, x0, x1, rollBottom, rollStart, rollEnd, beetle }) => ({ size, x0, x1, rollBottom, rollStart, rollEnd, beetle }))(JSON.parse(readFileSync(join(src, 'ui/loading-bar.json'), 'utf8'))))} };
export const GUST = ${await (async () => { await gust(join(dest, 'fx/gust.png')); return "require('../assets/art/fx/gust.png')"; })()};
export interface CardArt { id: string; kind: 'bug' | 'reptile' | 'arachnid' | 'amphibian' | 'crustacean' | 'hybrid' | 'guardian'; name: string; rarity: 'N' | 'R' | 'SR' | 'SSR' | 'UR'; types: Habitat[]; stage: number; image: number; layers: CardLayer[] }
/** One piece of a card, in drawing order. Places are x, y, width, height on a 720 by 1020 card. */
export interface CardLayer { k: 'scene' | 'glass' | 'frame' | 'shadow' | 'bug' | 'badge' | 'crest' | 'stage' | 'name'; image: number; r: number[]; clip?: number[] }
export const CARDS: CardArt[] = [
${await cards()}
];
${await (async () => {
  const living = JSON.parse(readFileSync(join(src, 'cards/living.json'), 'utf8'));
  const lights = await table(Object.entries(living.frame), async ([k, v]) => {
    const { fps, frames, cols } = lookup(manifest, basename(v.sheet));
    return `  '${k}': { sheet: ${await take(`${v.sheet}.png`)}, frames: ${frames}, fps: ${fps}, cols: ${cols} },`;
  });
  const air = await table(TYPES, async (t) => {
    const h = living.habitat[t];
    return `  ${t}: { sheet: ${await share(h.file, { width: basename(h.file).startsWith('b') ? 512 : 768 })}, dx: ${h.moveX}, dy: ${h.moveY}, opacity: ${h.opacity}${h.how === 'flash' ? ', flash: true' : ''} },`;
  });
  return `/** The light that plays over a card's frame. Common cards have none. */
export const CARD_LIGHT: Record<string, Strip> = {\n${lights}\n};
/** What moves in the air of each habitat, in card pixels per second. */
export const CARD_AIR: Record<Habitat, { sheet: number; dx: number; dy: number; opacity: number; flash?: boolean }> = {\n${air}\n};
/** Great horns that reach out from behind the rarest frames. */
export const CARD_HORNS = { image: ${await take(living.horns.file)}, r: [${living.horns.rect}] };`;
})()}
/** The logo in moving pieces, on a square of LOGO_LIVE.size. Bugs also have a lunge, played now and then: the painted sparks burst, then a glint. */
export const LOGO_LIVE = {
${await (async () => {
  const live = JSON.parse(readFileSync(join(src, 'brand/logo-live.json'), 'utf8'));
  await sharp(join(src, 'brand/logo.png')).resize(1024).png({ palette: true, quality: 95 }).toFile(join(dest, 'ui/logo.png'));
  const layers = await Promise.all(live.layers.map(async (l) => `    { name: '${l.layer}', ${l.file ? `image: ${await share(l.file)}` : `strip: ${await strip(`${l.sheet}.png`, 'play')}`}, r: [${l.rect}] },`));
  const lunge = await Promise.all(Object.entries(live.events.lunge).map(async ([k, f]) => `    'bug-${k}': ${await strip(`${f}.png`, 'play')},`));
  return `  size: ${live.size[0]}, every: [${live.events.every}], sparksAt: ${live.events.sparksAt}, burst: ${await strip(`${live.events.burst}.png`, 'play')}, glintAt: ${live.events.glintAt},\n  layers: [\n${layers.join('\n')}\n  ],\n  lunge: {\n${lunge.join('\n')}\n  },`.replaceAll('\\n', '\n');
})()}
} as { size: number; every: number[]; sparksAt: number; burst: Strip; glintAt: number; layers: { name: string; image?: number; strip?: Strip; r: number[] }[]; lunge: Record<string, Strip> };
/** Words painted in the logo's lettering, with their width divided by height. */
export const WORDS: Partial<Record<'${WORDS.join("' | '")}', { image: number; ratio: number }>> = {
${await table(WORDS, async (n) => {
  const f = `ui/words/${n}.png`;
  if (!existsSync(join(src, f))) { waiting.push(n); return ''; }
  const { width, height } = await sharp(join(src, f)).metadata();
  return `  '${n}': { image: ${await take(f, { width: 640, to: `ui-art/word-${n}.webp` })}, ratio: ${(width / height).toFixed(3)} },`;
})}
};
`;
if (waiting.length) console.log('Using stand-ins for:', waiting.join(', '));
writeFileSync(join(root, 'src/art.generated.ts'), code);
if (missing.length) { console.error('Missing:', missing.join(', ')); process.exitCode = 1; }
const count = (code.match(/sheet:/g) ?? []).length;
console.log(`Imported. ${count} animation strips found.`);
// The buttons and panels come painted with horned frames; the game shows plain stone plates instead (koba, 2027-01-02).
// Their faces are measured first, so words stay centered where the old faces were.
const { execFileSync } = await import('node:child_process');
execFileSync('node', [join(root, 'scripts/measure-plates.mjs')], { cwd: root, stdio: 'ignore' });
execFileSync('node', [join(root, 'scripts/make-hornless.mjs')], { cwd: root, stdio: 'inherit' });
