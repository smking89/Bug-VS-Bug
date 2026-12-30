// The phone's canvas, painted here by the same Skia library on a computer. Set SHOT to save the picture.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { mock, test } from 'node:test';

const nothing = () => null;
mock.module('react-native', { namedExports: { Platform: { OS: 'android' }, Image: nothing, View: nothing, Text: nothing, Pressable: nothing, PixelRatio: { get: () => 2 }, useWindowDimensions: nothing } });
mock.module('react-native-safe-area-context', { namedExports: { useSafeAreaInsets: nothing } });
mock.module('@react-native-async-storage/async-storage', { defaultExport: { getItem: () => Promise.resolve(null), setItem: () => Promise.resolve() } });

for (const clash of [false, true]) for (const up of [false, true]) test(`${clash ? 'team deathmatch' : 'a battle'} is painted on the phone canvas${up ? ', upright' : ''}`, async () => {
  const require = createRequire(import.meta.url);
  for (const e of ['.png', '.jpg', '.webp']) require.extensions[e] = (m) => { m.exports = m.filename; };
  const { LoadSkiaWeb } = require('@shopify/react-native-skia/lib/commonjs/web/LoadSkiaWeb.js');
  await LoadSkiaWeb();
  const { JsiSkApi } = require('@shopify/react-native-skia/lib/commonjs/skia/web/index.js');
  const Skia = JsiSkApi((globalThis as { CanvasKit?: unknown }).CanvasKit);
  const { SkiaPen, shrink } = await import('../src/ui/skiaPen');
  const { paintField, paintClash } = await import('../src/ui/paint');
  const { Battle } = await import('../src/game/engine');
  const face = Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(readFileSync('node_modules/@expo-google-fonts/saira-condensed/800ExtraBold/SairaCondensed_800ExtraBold.ttf')));
  const sheets = new Map<unknown, never>();
  const sheetFor = (src: unknown, cols: number, rows: number, w: number, h: number) => {
    if (!sheets.has(src)) sheets.set(src, shrink(Skia, Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(readFileSync(src as string)))!, cols, rows, w, h) as never);
    return sheets.get(src)!;
  };
  const pen = new SkiaPen(Skia, sheetFor as never, 2, (size) => Skia.Font(face, size));
  const { layout, tall } = await import('../src/ui/stage');
  const [W, H] = up ? [360, 780] : [640, 360], stage = up ? tall(W, H) : layout(W, H);
  const b = new Battle('campaign', 4);
  b.nectar = 9000;
  const put: [string, number, number][] = [['spitter', 0, 1], ['web-weaver', 1, 1], ['ladybug-medic', 2, 1], ['glow-scorpion', 3, 1], ['rhino-beetle', 4, 3]];
  for (const [id, lane, col] of put) { b.team = [id as never]; b.place(id as never, lane, col); }
  b.wave = 5; b.startWave();
  b.spawns = [{ id: 'stag-beetle', lane: 0, at: 0, build: 'alpha' }, { id: 'fly', lane: 1, at: 0, build: 'runt' }, { id: 'armored-rhino', lane: 3, at: 0 }];
  for (let t = 0; t < 7; t += 1 / 60) b.step(1 / 60);
  const { Clash } = await import('../src/game/clash');
  const c2 = new Clash({ blue: ['spitter', 'rhino-beetle', 'web-weaver'], red: ['spitter', 'ant-swarm', 'glow-scorpion'] } as never, 7, 'normal', { red: 'normal', blue: 'normal' });
  if (clash) for (let t = 0; t < 40; t += 1 / 60) c2.step(1 / 60);
  const surface = Skia.Surface.Make(W * 2, H * 2)!, c = surface.getCanvas();
  c.drawColor(Skia.Color('#27451f')); c.scale(2, 2);
  const { GroundPainter } = await import('../src/ui/ground');
  const ground = new GroundPainter(Skia, sheetFor as never, 2);
  if (process.env.WEATHER) b.weather = process.env.WEATHER as never;
  const scene = { battle: clash ? c2 : b, board: (process.env.BOARD ?? null) as never, night: !!process.env.NIGHT, quality: 'high' as const };
  ground.under(c, stage, scene);
  pen.begin(c);
  if (clash) paintClash(pen, c2, [{ kind: 'text', at: c2.time - 0.3, lane: 2, x: 4, text: '+2', color: '#ffd76a' }] as never, stage);
  else paintField(pen, b, [{ kind: 'text', at: b.time - 0.3, lane: 2, x: 4, text: 'STRONG!', color: '#ffd76a' }] as never, b.units[0].key, b.time - 0.2, stage);
  ground.over(c, stage, scene);
  surface.flush();
  const picture = surface.makeImageSnapshot();
  if (process.env.SHOT) writeFileSync(process.env.SHOT.replace('.png', `${clash ? '-clash' : ''}${up ? '-up' : ''}.png`), picture.encodeToBytes());
  const px = picture.readPixels() as Uint8Array;
  let painted = 0;
  for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i] - 0x27) + Math.abs(px[i + 1] - 0x45) + Math.abs(px[i + 2] - 0x1f) > 30) painted++;
  assert.ok(painted > 30000, `${painted}`);
});
