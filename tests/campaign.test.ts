import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, openUpTo, readWave, starsFor } from '../src/game/campaign';
import { BUGS, COLS, ENEMIES, isBoss, LANES, type UnitId, UNITS } from '../src/game/data';
import { matchup, weatherBoost } from '../src/game/types';
import { Battle, type GameEvent } from '../src/game/engine';

const DT = 1 / 30, TEAM: UnitId[] = ['nectar-firefly', 'spitter', 'rhino-beetle', 'web-weaver', 'thorn-cannon', 'glow-scorpion'];
const level = (n: number, seed = 1) => new Battle('campaign', seed, TEAM, undefined, [], undefined, {}, LEVELS[n - 1]);

test('eight levels of five to eight waves, clear or rainy, a boss only at the end', () => {
  assert.equal(LEVELS.length, 8);
  LEVELS.forEach((l, i) => {
    assert.equal(l.n, i + 1);
    assert.ok(l.waves.length >= 5 && l.waves.length <= 8, l.name);
    assert.ok(l.weather.every((w) => w === 'clear' || w === 'rain'));
    l.waves.forEach((w, k) => assert.equal(w.some((g) => isBoss(g.id)), i === 7 && k === l.waves.length - 1));
  });
  assert.deepEqual(readWave('3 fly, big stag-beetle'), [{ id: 'fly', many: 3, build: undefined }, { id: 'stag-beetle', many: 1, build: 'alpha' }]);
  assert.throws(() => readWave('3 flys'));
  assert.deepEqual([5, 4, 3, 2, 0].map(starsFor), [3, 2, 2, 1, 1]);
  assert.deepEqual([openUpTo([]), openUpTo([1, 3]), openUpTo(Array(8).fill(1))], [1, 3, 8]);
});

/** Goliath alone in the middle lane at x, about to charge. */
function duel(...bugs: [UnitId, number][]) {
  const b = level(8), seen: GameEvent[] = [];
  for (const [id, col] of bugs) { b.nectar = 999; b.readyAt[id] = 0; b.place(id, 2, col); }
  b.wave = 6; b.startWave();
  while (!b.enemies.some((e) => e.id === 'boss-goliath-stag')) { b.enemies = []; b.graves = []; b.step(DT); }
  const boss = b.enemies.find((e) => e.id === 'boss-goliath-stag')!;
  b.spawns = []; b.enemies = [boss];
  Object.assign(boss, { lane: 2, x: 6, callAt: Infinity, chargeAt: b.time });
  b.drainEvents();
  const go = (s: number) => { for (let t = 0; t < s; t += DT) { b.step(DT); seen.push(...b.drainEvents()); } };
  return { b, boss, go, saw: (t: string) => seen.filter((e) => e.type === t).length };
}

test('Goliath winds up, charges down its lane and is stopped by a sturdy bug', () => {
  const { b, boss, go, saw } = duel(['web-weaver', 5], ['rhino-beetle', 4]);
  go(1); assert.equal(saw('charge-ready'), 1); assert.equal(saw('charge'), 0); assert.ok(boss.x > 5.9);
  go(2);
  assert.equal(saw('charge'), 1); assert.equal(saw('charge-hit'), 2);
  assert.ok(!b.units.some((u) => u.id === 'web-weaver')); assert.ok(b.units.some((u) => u.id === 'rhino-beetle'));
  assert.ok(boss.x > 4.5 && !boss.ram);
});
test('a push stops the charge, and the armor blunts weak hits', () => {
  const one = duel(); one.go(0.5); one.b.givePower({ id: 'shockwave', tier: 2 }); one.b.usePower(0); one.go(3);
  assert.equal(one.saw('charge'), 0); assert.equal(one.saw('charge-stopped'), 1);
  const two = duel(['spitter', 0]); two.boss.chargeAt = Infinity; two.boss.stunUntil = 999;
  while (!two.saw('hit')) two.go(0.1);
  const lost = two.boss.maxHp - two.boss.hp;
  const blow = UNITS.spitter.damage * matchup(UNITS.spitter.types, ENEMIES['boss-goliath-stag'].types) * weatherBoost(two.b.weather, UNITS.spitter.types);
  assert.equal(lost, blow - 10);
});

/** Like the player in engine.test.ts: one decision every 1.2 s, looks after the most threatened lane. */
function player(b: Battle, merges: boolean) {
  let next = 0;
  return () => {
    if (b.time < next) return;
    next = b.time + 1.2;
    if (merges) for (const u of b.units) {
      const mate = b.partnersOf(u).find((m) => m.lane === u.lane && m.col > u.col);
      if (mate && b.units.filter((v) => v.lane === u.lane && BUGS[v.id].range > 2).length > 2) { b.merge(u.key, mate.key); return; }
    }
    if (b.wave <= 5) for (let lane = 0; lane < LANES; lane++) if (b.units.some((u) => u.lane === lane && u.id === 'spitter') && !b.unitAt(lane, 0) && b.place('nectar-firefly', lane, 0) === 'ok') return;
    const need = [...Array(LANES).keys()].map((lane) => {
      const foes = b.enemies.filter((e) => e.lane === lane).reduce((n, e) => n + (e.hp / 100) * (2 - e.x / COLS), 0);
      const own = b.units.filter((u) => u.lane === lane && u.id !== 'nectar-firefly').reduce((n, u) => n + u.spent / 40, 0);
      return { lane, n: foes - own };
    }).sort((x, y) => y.n - x.n);
    for (const { lane } of need) {
      const mine = b.units.filter((u) => u.lane === lane), shooters = mine.filter((u) => BUGS[u.id].range > 2).length;
      const want: UnitId = shooters && !mine.some((u) => u.id === 'rhino-beetle') ? 'rhino-beetle' : b.nectar > 260 ? 'thorn-cannon' : shooters % 2 ? 'web-weaver' : 'spitter';
      for (const col of want === 'rhino-beetle' ? [5, 4, 6] : [1, 2, 3, 4]) if (!b.unitAt(lane, col) && b.place(want, lane, col) === 'ok') return;
    }
  };
}
test('balance: easy at first, never hopeless', () => {
  const N = 20, table: number[][] = [];
  for (const l of LEVELS) {
    const row = [true, false].flatMap((merges) => {
      let wins = 0, stars = 0;
      for (let s = 0; s < N; s++) {
        const b = level(l.n, s * 7919 + l.n), act = player(b, merges);
        b.startWave();
        for (let t = 0; t < 1200 && !b.over; t += DT) { act(); b.step(DT); }
        assert.ok(b.over, l.name);
        if (b.phase === 'won') { wins++; stars += starsFor(b.guardians.filter((g) => g.state === 'ready').length); }
      }
      return [wins, stars / Math.max(1, wins)];
    });
    table.push(row);
    console.log(`${l.n} ${l.name}: merging ${row[0]}/${N} (${row[1].toFixed(1)} stars), not merging ${row[2]}/${N} (${row[3].toFixed(1)})`);
  }
  for (const [i, [wins]] of table.entries()) assert.ok(wins >= (i < 3 ? N : N * 0.7), `level ${i + 1}: ${wins}`);
});
