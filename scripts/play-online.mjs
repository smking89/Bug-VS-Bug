// Two players in two browsers: open packs, become friends and trade, against the stand-in server.
//   supabase/tests/run.sh serve &
//   EXPO_PUBLIC_SERVER_URL=http://127.0.0.1:54999 EXPO_PUBLIC_TEST_TOOLS=1 npm run build:web
//   node scripts/play-online.mjs [outDir]
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import http from 'node:http';
import { extname, join, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const out = process.argv[2] ?? '/tmp/online-shots';
const root = join(import.meta.dirname, '../dist');
mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const server = http.createServer((q, r) => {
  let f = join(root, normalize(decodeURIComponent(q.url.split('?')[0])));
  if (f.endsWith('/')) f += 'index.html';
  if (!existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' });
  createReadStream(f).pipe(r);
}).listen(0);
const url = `http://127.0.0.1:${server.address().port}/`;
const sizes = { Ann: { width: 852, height: 393, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true }, Bob: { width: 1280, height: 800 } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;

async function player(name) {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--no-proxy-server'] });
  const page = await browser.newPage(), viewport = sizes[name];
  await page.setViewport(viewport);
  page.on('pageerror', (e) => { bad++; console.log(name, 'ERROR', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') console.log(name, 'error', m.text().slice(0, 200)); });
  await page.evaluateOnNewDocument((n) => { if (!localStorage.getItem('bug-vs-bug-save')) localStorage.setItem('bug-vs-bug-save', JSON.stringify({ name: n, lessons: 3 })); }, name);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  const hit = async (sel, nth = 0) => {
    await page.waitForSelector(sel, { timeout: 20000 });
    const b = await (await page.$$(sel))[nth].boundingBox();
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    if (viewport.hasTouch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
    await wait(250);
  };
  const says = (text) => page.waitForFunction((t) => document.body.innerText.toLowerCase().includes(t.toLowerCase()), { timeout: 20000 }, text).catch(() => { bad++; console.log(name, `never saw "${text}"`); });
  const shot = (what) => page.screenshot({ path: `${out}/${name}-${what}.png` });
  // The title is there before the loading screen has gone.
  await page.waitForSelector('[data-testid="online"]', { timeout: 30000 });
  await wait(1500);
  await hit('[data-testid="online"]');
  return { name, page, browser, hit, says, shot };
}

const [ann, bob] = await Promise.all([player('Ann'), player('Bob')]);
// Packs: the one every new player starts with, and two for testing.
await Promise.all([ann, bob].map(async (p) => {
  await p.hit('[data-testid="open-booster"]'); await p.says('Your best card');
  await p.shot('1-pack');
  await p.hit('[data-testid="daily"]'); await p.says('Mini Pack for today'); await p.hit('[data-testid="open-mini"]'); await p.says('Your best card');
  await p.hit('[data-testid="test-box"]'); await p.says('box to try'); await p.hit('[data-testid="open-box"]'); await p.says('Your best card');
  await wait(600); await p.shot('2-box');
  await p.hit('[data-testid="tab-friends"]');
  await p.page.waitForSelector('[data-testid="my-code"]');
}));
const code = await bob.page.$eval('[data-testid="my-code"]', (e) => e.textContent);
console.log("Bob's friend code:", code);
await ann.hit('[aria-label="Their friend code"]'); await ann.page.keyboard.type(code.toLowerCase());
await ann.hit('[data-testid="add-friend"]'); await ann.says('Asked');
await ann.shot('3-asked');
await bob.hit('[data-testid="accept"]'); await bob.says('are friends now');
await bob.shot('3-friends');
await ann.hit('[data-testid="trade"]'); await bob.hit('[data-testid="trade"]');
await ann.hit('[data-testid="mine-N"]'); await ann.hit('[data-testid="mine-R"]');
await bob.says('Ann'); await bob.hit('[data-testid="mine-N"]');
await ann.says('Both sides must match'); await ann.shot('4-not-fair');
await bob.hit('[data-testid="mine-R"]');
await ann.says('A fair trade'); await bob.says('A fair trade');
await ann.hit('[data-testid="confirm"]'); await ann.says('Waiting for Bob'); await bob.says('Ann has confirmed');
await Promise.all([ann.shot('5-waiting'), bob.shot('5-your-turn')]);
await bob.hit('[data-testid="confirm"]'); await bob.says('Traded'); await ann.says('Traded');
await wait(400); await Promise.all([ann.shot('6-traded'), bob.shot('6-traded')]);
// Gifts: Bob is made the owner on the server, finds Ann by name and gives her a pack and coins. Ann has no Give tab.
await ann.hit('[data-testid="trade-done"]'); await bob.hit('[data-testid="trade-done"]');
if (await ann.page.$('[data-testid="tab-give"]')) { bad++; console.log('Ann sees the Give tab'); }
const coins = () => ann.page.evaluate(() => JSON.parse(localStorage.getItem('bug-vs-bug-save')).coins);
const before = (await coins()) ?? 100; // A save that has never been written starts with 100.
await fetch(`${process.env.EXPO_PUBLIC_SERVER_URL ?? 'http://127.0.0.1:54999'}/test/owner?name=Bob`);
await bob.hit('[data-testid="tab-give"]');
await bob.hit('[aria-label="Name or friend code"]'); await bob.page.keyboard.type('an'); await bob.hit('[data-testid="find-player"]'); await bob.says('A gift for Ann');
await bob.hit('[aria-label="A few words for the player (optional)"]'); await bob.page.keyboard.type('Thanks for playing');
await bob.hit('[data-testid="give"]'); await bob.says('Given to Ann: 1 x Booster Pack');
await bob.hit('[data-testid="gift-coins"]'); await bob.hit('[aria-label="How many"]'); await bob.page.keyboard.press('End'); await bob.page.keyboard.type('00');
await bob.hit('[data-testid="give"]'); await bob.says('Given to Ann: 100 coins');
await wait(300); await bob.shot('7-give');
await ann.says('A gift for you'); await ann.says('100 coins'); await ann.says('Thanks for playing'); await ann.shot('7-gift');
await ann.hit('[data-testid="gift-thanks"]'); await wait(600);
if ((await coins()) !== before + 100) { bad++; console.log(`The coins did not arrive: ${before} became ${await coins()}`); }
// A new phone: Ann makes a recovery code, and a third browser brings her account over.
await ann.hit('[data-testid="tab-account"]'); await ann.hit('[data-testid="make-code"]');
await ann.page.waitForSelector('[data-testid="recovery-code"]');
const recovery = await ann.page.$eval('[data-testid="recovery-code"]', (e) => e.textContent);
const cardsOf = (p) => p.page.evaluate(() => document.body.innerText.match(/(\d+) CARDS/)?.[1]);
const had = await cardsOf(ann);
await ann.shot('7-recovery');
sizes.Cat = { width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const cat = await player('Cat');
await cat.hit('[data-testid="tab-account"]'); await cat.hit('[aria-label="Recovery code"]'); await cat.page.keyboard.type(recovery);
await cat.hit('[data-testid="use-code"]'); await cat.hit('[data-testid="use-code"]'); await cat.says('Welcome back');
const has = await cardsOf(cat);
await cat.shot('8-new-phone');
if (has !== had) { bad++; console.log(`The new phone has ${has} cards, the old one had ${had}`); }
console.log(bad ? `${bad} problems` : `All good: packs, friends, a trade and a move to a new phone (${has} cards). Screenshots in ${out}`);
await Promise.all([ann, bob, cat].map((p) => p.browser.close()));
server.close();
process.exit(bad ? 1 : 0);
