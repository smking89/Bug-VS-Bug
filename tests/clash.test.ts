// Team deathmatch: both sides follow the same rules, and the three computer teams differ in strength.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Clash, CLASH, type ClashEvent, type Difficulty, rivalTeam, SIDES } from '../src/game/clash';
import { type Power, STARTER_TEAM } from '../src/game/data';

const DT = 1 / 30;
const quiet = (seed = 1) => new Clash({ blue: ['spitter', 'rhino-beetle', 'thorn-cannon'], red: ['spitter', 'rhino-beetle', 'stag-beetle' as never] }, seed, 'normal', {});
const run = (c: Clash, seconds: number) => { const out: ClashEvent[] = []; for (let t = 0; t < seconds && !c.over; t += DT) { c.step(DT); out.push(...c.drainEvents()); } return out; };
const send = (c: Clash, side: 'blue' | 'red', id: never | string, lane: number) => { c.nectar[side] = 999; c.ready[side] = {}; assert.equal(c.send(side, id as never, lane), 'ok'); return c.fighters[c.fighters.length - 1]; };

test('two of a kind that meet become one, and an open lane scores at the far end', () => {
  const c = quiet(); send(c, 'blue', 'rhino-beetle', 2); run(c, 1.2); send(c, 'blue', 'rhino-beetle', 2);
  c.fighters[0].x = c.fighters[1].x + 0.2;
  run(c, 0.5);
  assert.equal(c.fighters.length, 1); assert.equal(c.fighters[0].level, 2);
  run(c, 40); assert.equal(c.score.blue, CLASH.breach); assert.equal(c.fighters.length, 0);
});

test('power-ups: both sides choose from the same two, twins merge, and each one works', () => {
  const c = quiet(); run(c, 14.2);
  assert.deepEqual(c.offer.blue!.two, c.offer.red!.two);
  const p = c.offer.blue!.two[1]; c.powers.blue[0] = { ...p }; assert.ok(c.pick('blue', 1));
  assert.deepEqual(c.powers.blue[0], { id: p.id, tier: 2 });
  run(c, CLASH.giftOpen); assert.equal(c.offer.red, null); assert.ok(c.powers.red[0]);
  const use = (power: Power, set: (c: Clash) => void) => { const d = quiet(); set(d); d.powers.blue = [power, null, null]; const ok = d.use('blue', 0); return { d, ok }; };
  assert.equal(use({ id: 'earthquake', tier: 1 }, () => {}).ok, false); // nobody to shake
  const foe = (d: Clash) => { send(d, 'red', 'rhino-beetle', 2); };
  const q = use({ id: 'earthquake', tier: 1 }, foe).d; assert.ok(q.fighters[0].hp < q.fighters[0].maxHp && q.fighters[0].stunUntil! > 0);
  const g = use({ id: 'shockwave', tier: 1 }, (d) => { foe(d); d.fighters[0].x = 2; }).d; assert.ok(g.fighters[0].x > 4);
  const m = use({ id: 'mutiny', tier: 1 }, foe).d; assert.equal(m.fighters[0].side, 'blue'); m.fighters[0].x = 4; run(m, 7); assert.equal(m.fighters[0].side, 'red');
  const a = use({ id: 'auto-merge', tier: 2 }, (d) => { send(d, 'blue', 'spitter', 0); send(d, 'blue', 'spitter', 4); }).d; run(a, 0.2); assert.equal(a.fighters.length, 1);
  const n = use({ id: 'nectar-rush', tier: 1 }, () => {}).d; n.nectar = { blue: 0, red: 0 }; run(n, 5); assert.ok(n.nectar.blue >= n.nectar.red * 2 && n.nectar.red > 0);
  const w = use({ id: 'all-directions', tier: 1 }, (d) => { send(d, 'blue', 'spitter', 2); send(d, 'red', 'rhino-beetle', 1); d.fighters[1].x = 3; send(d, 'red', 'rhino-beetle', 2); d.fighters[2].x = 3; }).d; run(w, 2); assert.ok(w.fighters.find((f) => f.lane === 1)!.hp < w.fighters.find((f) => f.lane === 1)!.maxHp);
});

test('a traitor is worth nothing when it falls', () => {
  const c = quiet(); send(c, 'red', 'rhino-beetle', 2); c.powers.blue = [{ id: 'mutiny', tier: 1 }, null, null]; c.use('blue', 0);
  c.fighters[0].hp = 0; run(c, 0.1); assert.deepEqual(c.score, { blue: 0, red: 0 });
});

/** Two computer teams against each other. */
function match(blue: Difficulty, red: Difficulty, seed: number) {
  let s = seed; const random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const c = new Clash({ blue: rivalTeam(random), red: rivalTeam(random) }, seed * 77, red, { blue, red });
  const seen = run(c, 900);
  return { c, seen };
}
test('balance: harder teams win more, matches end, and the computer merges and uses power-ups', () => {
  const wins = (a: Difficulty, b: Difficulty) => { let n = 0; for (let i = 1; i <= 24; i++) { const { c } = match(i % 2 ? a : b, i % 2 ? b : a, i * 31); assert.ok(c.over); if (c.winner === (i % 2 ? 'blue' : 'red')) n++; } return n; };
  const even = wins('normal', 'normal'), up = wins('normal', 'easy'), top = wins('hard', 'normal');
  let time = 0, merges = 0, powers = 0, points = 0, hybrids = 0;
  for (let i = 1; i <= 12; i++) { const { c, seen } = match('normal', 'normal', i * 97); time += c.time / 12; points += Math.max(...SIDES.map((x) => c.score[x])) / 12; for (const e of seen) { if (e.type === 'merge') { merges += 1 / 12; if (e.from.id !== e.result) hybrids += 1 / 12; } if (e.type === 'power') powers += 1 / 12; } }
  console.log(`normal beats normal ${even}/24, easy ${up}/24; hard beats normal ${top}/24; ${time.toFixed(0)} s, ${points.toFixed(0)} points, ${merges.toFixed(1)} merges (${hybrids.toFixed(1)} hybrids), ${powers.toFixed(1)} power-ups`);
  // Over 96 matches normal beats easy about 77 times in 100 and hard beats normal about 62; with 24 matches the count swings by three or four with the teams drawn.
  assert.ok(up >= 16 && top >= 12 && merges >= 4 && powers >= 5);
});
test('the starter team can beat an easy computer', () => {
  let n = 0; for (let i = 0; i < 12; i++) { let s = i + 5; const c = new Clash({ blue: STARTER_TEAM, red: rivalTeam(() => ((s = (s * 16807) % 2147483647) / 2147483647)) }, i * 991, 'easy', { blue: 'normal', red: 'easy' }); run(c, 900); if (c.winner === 'blue') n++; }
  console.log(`starter team: ${n}/12`); assert.ok(n >= 8);
});
test('worn weapons fight in a match, for both sides', () => {
  const gear = { 'rhino-beetle': { weapon: 'cannon-4' } } as const;
  const c = new Clash({ blue: ['rhino-beetle'], red: ['rhino-beetle'] }, 3, 'normal', {}, { blue: gear, red: gear });
  c.nectar = { blue: 900, red: 900 };
  c.send('blue', 'rhino-beetle', 1); c.send('red', 'rhino-beetle', 1);
  const seen = new Set<string>();
  for (let t = 0; t < 4; t += 1 / 60) { c.step(1 / 60); for (const e of c.drainEvents()) if (e.type === 'arm-hit') seen.add((e as { side: string }).side); }
  assert.deepEqual([...seen].sort(), ['blue', 'red']);
});
