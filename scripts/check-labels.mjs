// Checks that words sit in the middle of their painted plates. Opens the web build at a phone's size, walks
// through the screens, and for every label (kit.tsx Label, marked data-label) measures the ink of its letters:
// it fails when their middle is more than a point from the middle of the plate's face, or when they cross it.
//   npm run build:preview && node scripts/check-labels.mjs [folder with the build] [chrome]
import { createReadStream, existsSync, statSync } from 'node:fs';
import http from 'node:http';
import { join, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const root = process.argv[2] ?? 'web-preview', chrome = process.argv[3] ?? process.env.CHROME ?? '/usr/bin/google-chrome';
const server = http.createServer((q, r) => {
  let f = join(root, normalize(decodeURIComponent(q.url.split('?')[0])));
  if (f.endsWith('/')) f += 'index.html';
  if (!existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': { html: 'text/html', js: 'text/javascript' }[f.split('.').pop()] ?? 'application/octet-stream' });
  createReadStream(f).pipe(r);
}).listen(0);
const browser = await puppeteer.launch({ executablePath: chrome, args: ['--no-sandbox', '--no-proxy-server'] }), page = await browser.newPage();
await page.setViewport({ width: 360, height: 780, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.evaluateOnNewDocument(() => localStorage.setItem('bug-vs-bug-save', JSON.stringify({ name: 'Wwwwwwwwwwwwww', lessons: 3, coins: 900, campaign: [3, 2, 3] })));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const tap = async (sel) => { const e = await page.waitForSelector(sel, { timeout: 8000 }); const r = await e.boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await nap(700); };
const back = () => tap('[aria-label="Back"]');

/** Every label on the screen: where its letters' ink is, against the face it stands on. */
const measure = () => page.evaluate(() => {
  const pen = document.createElement('canvas').getContext('2d');
  return [...document.querySelectorAll('[data-label]')].map((mark) => {
    const face = mark.parentElement.getBoundingClientRect(), leaf = [...mark.querySelectorAll('*')].reverse().find((e) => e.childElementCount === 0 && e.textContent.trim()) ?? mark;
    const text = leaf.textContent, box = leaf.getBoundingClientRect(), style = getComputedStyle(leaf);
    if (!box.width || !face.width) return null;
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const m = pen.measureText(text), line = parseFloat(style.lineHeight);
    // The baseline inside a line box: the font's own box is centered in it.
    const baseline = box.top + (line - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
    const top = baseline - m.actualBoundingBoxAscent, bottom = baseline + m.actualBoundingBoxDescent;
    const left = box.left + (box.width - m.width) / 2, right = left + m.width;
    return { text, plate: mark.dataset.label, offY: (top + bottom) / 2 - (face.top + face.height / 2), offX: (left + right) / 2 - (face.left + face.width / 2),
      out: Math.max(face.top - top, bottom - face.bottom, face.left - left, right - face.right), px: parseFloat(style.fontSize) };
  }).filter(Boolean);
});
const bad = []; let seen = 0;
async function check(screen) {
  await nap(500);
  for (const l of await measure()) {
    seen++;
    // Letters with a tail, like g, y or Q, hang a little lower than capitals: two points are allowed there.
    const slack = /[gjpqyQ,;]/.test(l.text) ? 2 : 1;
    if (Math.abs(l.offY) > slack || Math.abs(l.offX) > 1 || l.out > 0) bad.push(`${screen}: "${l.text}" on ${l.plate}: ${l.offX.toFixed(1)} across, ${l.offY.toFixed(1)} down${l.out > 0 ? `, ${l.out.toFixed(1)} over the edge` : ''} (letters ${l.px.toFixed(1)} px)`);
  }
}
try {
  const id = (s) => `[data-testid="${s}"]`;
  const home = async () => { for (let i = 0; i < 3 && !(await page.$(id('nav-home'))); i++) await back().catch(() => page.keyboard.press('Escape')); await tap(id('nav-home')).catch(() => {}); };
  const mode = async (want) => { for (let i = 0; i < 8 && !(await page.$(id(want))); i++) await tap('[aria-label="Next mode"]'); };
  await page.waitForSelector(id('nav-home'), { timeout: 30000 }); await nap(1500);
  await check('home');
  await tap(id('nav-cards')); await check('cards');
  for (const [part, open] of [['part-collection', 'all-cards'], ['part-decks', 'edit-decks'], ['part-team', 'change-team']]) {
    await tap(id(part)); await check(part); await tap(id(open)); await check(open); await back(); await nap(400);
    if (!(await page.$(id(part)))) await tap(id('nav-cards'));
  }
  await home();
  for (const name of ['shop', 'packs', 'online', 'pass', 'settings', 'tools']) {
    if (!(await page.$(id(name)))) continue;
    await tap(id(name)); await check(name); await home();
  }
  await mode('kingdoms'); await tap(id('kingdoms')); await check('kingdom map');
  const realm = await page.$('[data-testid^="realm-"]'); if (realm) { await realm.click(); await nap(900); await check('realm'); }
  await home();
  await mode('lawn'); await tap(id('lawn')); await check('lawn chooser'); await tap(id('battle')); await check('before battle');
} catch (e) { bad.push(`The walk through the screens stopped: ${e.message}`); }
await browser.close(); server.close();
console.log(`${seen} labels measured, ${bad.length} wrong`);
for (const b of bad) console.log('  ' + b);
process.exit(bad.length || seen < 20 ? 1 : 0);
