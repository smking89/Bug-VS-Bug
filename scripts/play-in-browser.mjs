// Plays the built web game in a real browser and saves screenshots.
// npm run build:web && node scripts/play-in-browser.mjs [outDir]
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import http from 'node:http';
import { extname, join, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const out = process.argv[2] ?? '/tmp/shots';
const root = process.argv[3] ?? join(import.meta.dirname, '../dist');
mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const server = http.createServer((q, r) => {
  let f = join(root, normalize(decodeURIComponent(q.url.split('?')[0])));
  if (f.endsWith('/')) f += 'index.html';
  if (!existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' });
  createReadStream(f).pipe(r);
}).listen(0);
const url = `http://127.0.0.1:${server.address().port}/`;
const launch = () => puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--no-proxy-server'] });

const sizes = {
  phone: { width: 852, height: 393, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true },
  upright: { width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tablet: { width: 1024, height: 768, isMobile: true, hasTouch: true, isLandscape: true },
  desktop: { width: 1440, height: 900 },
  pane: { width: 720, height: 900 },
};
let bad = 0;
// One browser per size, side by side: a background tab would stop its own clock.
await Promise.all(Object.entries(sizes).map(async ([name, viewport]) => {
  const browser = await launch();
  const page = await browser.newPage();
  await page.setViewport(viewport);
  page.on('pageerror', (e) => { bad++; console.log(name, 'ERROR', e.message); });
  page.on('console', (m) => { if (['error', 'warn'].includes(m.type())) console.log(name, m.type(), m.text().slice(0, 200)); });
  page.on('requestfailed', (r) => console.log(name, 'request failed', r.url()));
  page.on('response', (r) => { if (r.status() >= 400) console.log(name, r.status(), r.url()); });
  const hit = async (sel) => {
    const el = await page.waitForSelector(sel, { timeout: 8000 });
    const b = await el.boundingBox();
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    if (viewport.hasTouch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
    await new Promise((r) => setTimeout(r, 80));
  };
  const nectar = () => page.$eval('[aria-label$=" Nectar"]:not([role])', (e) => +e.textContent);
  // A returning player: the name is chosen and the first lessons are done.
  await page.evaluateOnNewDocument(() => localStorage.setItem('bug-vs-bug-save', JSON.stringify({ name: 'Tester', lessons: 3 })));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[aria-label="Loading"]', { timeout: 20000 });
  await new Promise((r) => setTimeout(r, 700));
  await page.screenshot({ path: `${out}/${name}-loading.png` });
  await page.waitForSelector('[aria-label="Battle"]', { timeout: 20000 });
  await new Promise((r) => setTimeout(r, 1200));
  await page.screenshot({ path: `${out}/${name}-title.png` });
  await hit('[aria-label="Battle"]');
  await hit('[data-testid="slot-3"]');
  await hit('[data-testid="owned-ant-swarm"]');
  await new Promise((r) => setTimeout(r, 500));
  await page.screenshot({ path: `${out}/${name}-team.png` });
  await hit('[aria-label="Battle!"]');
  await new Promise((r) => setTimeout(r, 900));
  await page.screenshot({ path: `${out}/${name}-rollout.png` });
  await hit('[aria-label="Skip"]');
  await hit('[data-testid="card-spitter"]');
  await page.screenshot({ path: `${out}/${name}-placing.png` });
  await hit('[data-testid="tile-2-1"]');
  await hit('[data-testid="card-ant-swarm"]');
  await hit('[data-testid="tile-1-3"]');
  await hit('[data-testid="card-rhino-beetle"]');
  await hit('[data-testid="tile-3-4"]');
  await hit('[data-testid="tile-3-4"]'); // picks it: Ant Swarm in lane 2 should glow
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: `${out}/${name}-merge.png` });
  await hit('[data-testid="tile-1-3"]');
  await page.waitForFunction(() => document.body.innerText.includes('STEEL CENTISTAG'), { timeout: 3000 }).catch(() => { bad++; console.log(name, 'merge did not happen'); });
  await new Promise((r) => setTimeout(r, 120));
  await page.screenshot({ path: `${out}/${name}-merged.png` });
  await hit('[data-testid="tile-1-3"]'); // let go of it
  if ((await nectar()) !== 0) { bad++; console.log(name, 'expected 0 Nectar, saw', await nectar()); }
  await hit('[aria-label="Ready!"]');
  const fps = await page.evaluate(() => new Promise((done) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t > 7000 ? done(Math.round(n / 7)) : requestAnimationFrame(f); }; f(); }));
  await page.screenshot({ path: `${out}/${name}-wave.png` });
  await hit('[data-testid="tile-2-1"]');
  await page.screenshot({ path: `${out}/${name}-picked.png` });
  await hit('[aria-label="Change team"]');
  await hit('[data-testid="slot-4"]');
  await hit('[data-testid="owned-needle-mosquito"]');
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: `${out}/${name}-swap.png` });
  await hit('[aria-label="Fight on"]');
  if (!(await page.$('[data-testid="card-needle-mosquito"]'))) { bad++; console.log(name, 'swap did not reach the bar'); }
  await hit('[aria-label="Pause"]');
  await page.screenshot({ path: `${out}/${name}-paused.png` });
  const before = await nectar(); await new Promise((r) => setTimeout(r, 6000));
  if ((await nectar()) !== before) { bad++; console.log(name, 'Nectar grew while paused'); }
  console.log(name, 'ok,', fps, 'fps');
  await browser.close();
}));
server.close();
process.exit(bad ? 1 : 0);
