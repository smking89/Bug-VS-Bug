// How smoothly the web game runs, on a processor slowed down to stand in for a phone.
// npm run build:web && node scripts/make-web-preview.mjs && node scripts/measure-speed.mjs [web-preview] [slowdown=4] [only]
import { createReadStream, existsSync, statSync } from 'node:fs';
import http from 'node:http';
import { join, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const root = process.argv[2] ?? 'web-preview', rate = Number(process.argv[3] ?? 4), only = process.argv[4];
const types = { html: 'text/html', js: 'text/javascript', webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', jpg: 'image/jpeg' };
const server = http.createServer((q, r) => {
  let f = join(root, normalize(decodeURIComponent(q.url.split('?')[0])));
  if (f.endsWith('/')) f += 'index.html';
  if (!existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[f.split('.').pop()] ?? 'application/octet-stream' });
  createReadStream(f).pipe(r);
}).listen(0);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', protocolTimeout: 120000, args: [...(process.env.FLAGS ? process.env.FLAGS.split(' ') : []), '--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--no-proxy-server'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(name, go) {
  if (only && !name.includes(only)) return;
  const page = await (await browser.createBrowserContext()).newPage();
  page.on('console', (m) => { if (m.text().startsWith('COUNT')) console.log(m.text()); });
  page.on('pageerror', (e) => console.log(name, 'ERROR', e.message));
  await page.setViewport(process.env.PANE ? { width: 980, height: 676, hasTouch: true } : { width: 852, height: 393, deviceScaleFactor: Number(process.env.DPR ?? 2), isMobile: true, hasTouch: true, isLandscape: true });
  await page.evaluateOnNewDocument((more) => {
    localStorage.setItem('bug-vs-bug-save', JSON.stringify({ name: 'Tester', lessons: 3, coins: 900, ...JSON.parse(more) }));
    window.benchClash = (c) => { window.clash = c; };
    window.benchBattle = (b) => { if (window.fill) window.fill(b); };
    // A full lawn that stays full: every bug healed, enemies in every lane, shots flying.
    window.fill = (b) => {
      const ids = ['nectar-firefly', 'spitter', 'web-weaver', 'glow-scorpion', 'thorn-cannon', 'rhino-beetle'];
      for (let lane = 0; lane < 5; lane++) for (let col = 0; col < 6; col++) {
        b.nectar = 9999; b.cooldowns = {}; for (const k of Object.keys(b)) if (/ready|recharge/i.test(k) && typeof b[k] === 'object') b[k] = {};
        b.team = ids; b.place(ids[(col + lane) % 6], lane, col);
      }
      b.startWave();
      const step = b.step.bind(b);
      const kinds = ['fly', 'crimson-hornet', 'black-widow', 'shield-termite', 'stag-beetle', 'armored-rhino'];
      b.step = (dt) => {
        for (const x of b.units) x.hp = x.maxHp;
        if (!b.spawns.length || b.enemies.length < 20) for (let i = 0; b.enemies.length + b.spawns.length < 24 && i < 3; i++) b.spawns.push({ id: kinds[Math.floor(Math.random() * 6)], lane: Math.floor(Math.random() * 5), at: b.time });
        step(dt);
      };
      window.battle = b;
    };
  }, process.env.SAVE ?? '{}');
  await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[aria-label="Battle"]', { timeout: 60000 });
  const tap = (sel) => page.waitForSelector(sel, { timeout: 30000 }).then((e) => e.evaluate((n) => { const r = n.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })).then(([x, y]) => page.touchscreen.tap(x, y));
  await go(page, tap);
  if (process.env.EVAL) await page.evaluate(process.env.EVAL);
  const cdp = await page.createCDPSession();
  await cdp.send('Performance.enable');
  if (process.env.PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await wait(1500);
  const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const a = await read();
  const frames = await page.evaluate(() => new Promise((done) => {
    const out = []; let last = performance.now(); const end = last + 6000;
    const f = (t) => { out.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else done(out.slice(1)); };
    requestAnimationFrame(f);
  }));
  const b = await read();
  if (process.env.PROFILE) {
    const { profile } = await cdp.send('Profiler.stop');
    const self = new Map(), dt = profile.timeDeltas; const by = new Map(profile.nodes.map((n) => [n.id, n]));
    profile.samples.forEach((s, i) => { const n = by.get(s), k = `${n.callFrame.functionName || '?'} ${n.callFrame.lineNumber}:${n.callFrame.columnNumber}`; self.set(k, (self.get(k) ?? 0) + dt[i] / 1000); });
    console.log([...self].sort((x, y) => y[1] - x[1]).slice(0, 25).map(([k, v]) => `   ${v.toFixed(0)}ms ${k}`).join('\n'));
  }
  const n = frames.length, sum = frames.reduce((x, y) => x + y, 0), sorted = [...frames].sort((x, y) => x - y);
  const per = (k) => (((b[k] - a[k]) * 1000) / n).toFixed(1);
  console.log(`${name.padEnd(9)} ${(1000 / (sum / n)).toFixed(0).padStart(3)} fps  worst 5% ${sorted[Math.floor(n * 0.95)].toFixed(0)} ms | per frame: script ${per('ScriptDuration')}  style ${per('RecalcStyleDuration')}  layout ${per('LayoutDuration')}  all main-thread work ${per('TaskDuration')} ms | nodes ${b.Nodes}`);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/${name}.png` });
  await page.browserContext().close();
}
await run('menu', async () => {});
await run('empty', async (p, tap) => { await p.evaluate(() => { window.fill = null; }); await tap('[aria-label="Battle"]'); await tap('[aria-label="Battle!"]'); await tap('[aria-label="Skip"]'); });
await run('full', async (p, tap) => { await tap('[aria-label="Battle"]'); await tap('[aria-label="Battle!"]'); await wait(1500); await tap('[aria-label="Skip"]'); await wait(6000); });
await run('clash', async (p, tap) => { await tap('[aria-label="Team deathmatch"]'); await tap('[aria-label="Battle!"]'); await tap('[aria-label="Hard"]'); await wait(1000); await p.evaluate(() => setInterval(() => { const c = window.clash; c.nectar.blue = 700; for (const id of c.teams.blue) c.send('blue', id, Math.floor(Math.random() * 5)); }, 700)); await wait(12000); console.log(await p.evaluate(() => `fighters ${window.clash.fighters.length} shots ${window.clash.shots.length} ` + JSON.stringify(globalThis.battleSpeed ?? ''))); });
await run('cards', async (p, tap) => { await tap('[aria-label="Cards"]'); await wait(2500); });
await run('shop', async (p, tap) => { await tap('[aria-label="Shop"]'); await wait(1000); });
await browser.close(); server.close();
