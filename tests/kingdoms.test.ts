import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENEMIES, isBoss, type UnitId } from '../src/game/data';
import { Battle } from '../src/game/engine';
import { ahead, AGAIN, cleanJourney, enter, fightAt, fightsAt, FRESH, HEART_PRICE, HEARTS, isFight, type Journey, levelOf, mysteryAt, PRIZE, realmOpen, REALMS, settle, shutBy, visit } from '../src/game/kingdoms';

const TEAM: UnitId[] = ['nectar-firefly', 'spitter', 'rhino-beetle', 'web-weaver', 'thorn-cannon', 'glow-scorpion'];
/** Walks a realm to its boss, always taking the given branch, winning every fight. */
function walk(j: Journey, branch: 0 | 1) {
  let coins = 0;
  for (let i = 0; i < 20 && j.realm; i++) {
    const to = ahead(j)[Math.min(branch, ahead(j).length - 1)];
    const o = fightsAt(j, to) ? settle(j, to, true) : visit(j, to);
    assert.ok(o, to);
    coins += o.coins; j = o.journey;
  }
  return { j, coins };
}

test('six realms in two kingdoms, each a trail that splits twice and ends at a boss', () => {
  assert.deepEqual(REALMS.map((r) => r.id), ['verdant', 'swamp', 'crystal', 'volcanic', 'webbed', 'dunes']);
  assert.deepEqual(REALMS.map((r) => r.kingdom), ['insect', 'insect', 'insect', 'insect', 'arachnid', 'arachnid']);
  for (const r of REALMS) {
    const ids = r.stops.map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(isBoss(r.boss) && r.foes.every((f) => f in ENEMIES && !isBoss(f)), r.id);
    for (const s of r.stops) {
      assert.ok(s.x > 0.1 && s.x < 0.9 && s.y > 0.1 && s.y < 0.9, `${r.id} ${s.id}`);
      assert.ok(s.next.every((n) => ids.includes(n)));
      // Trails only lead up the map.
      for (const n of s.next) assert.ok(r.stops.find((x) => x.id === n)!.y < s.y, `${r.id} ${s.id} to ${n}`);
      assert.equal(s.next.length === 0, s.kind === 'boss');
    }
    assert.equal(r.stops[0].kind, 'home');
    assert.equal(r.stops[0].next.length, 2);
    // Every stop can be reached from the start.
    const seen = new Set(['start']);
    for (const s of r.stops) if (seen.has(s.id)) s.next.forEach((n) => seen.add(n));
    assert.equal(seen.size, ids.length, r.id);
  }
});

test('realms open one after the other, and the root wall waits for the whole Insect kingdom', () => {
  assert.ok(realmOpen(FRESH, 'verdant') && !realmOpen(FRESH, 'swamp'));
  assert.equal(shutBy(FRESH, 'verdant'), null);
  assert.match(shutBy(FRESH, 'swamp')!, /Hornet Queen in Verdant/);
  assert.match(shutBy(FRESH, 'webbed')!, /root wall/);
  assert.equal(enter(FRESH, 'swamp'), FRESH);
  const three = { ...FRESH, won: ['verdant', 'swamp', 'crystal'] as Journey['won'] };
  assert.ok(realmOpen(three, 'volcanic') && !realmOpen(three, 'webbed'));
  assert.ok(realmOpen({ won: ['verdant', 'swamp', 'crystal', 'volcanic'] }, 'webbed'));
});

test('a journey: either branch reaches the boss, and beating it wins the realm', () => {
  for (const r of REALMS) for (const branch of [0, 1] as const) {
    const start = enter({ ...FRESH, won: REALMS.slice(0, REALMS.indexOf(r)).map((x) => x.id) }, r.id);
    assert.equal(start.realm, r.id);
    const { j, coins } = walk(start, branch);
    assert.equal(j.realm, null);
    assert.ok(j.won.includes(r.id));
    assert.ok(coins >= PRIZE.boss + PRIZE.rival, `${r.id} ${coins}`);
    // A second journey pays a share.
    const again = walk(enter(j, r.id), branch);
    assert.ok(again.coins <= coins * AGAIN + 40 && again.coins > 0);
    assert.equal(again.j.won.length, j.won.length);
  }
});

test('a loss costs a heart, and the last one drives the team back to the start', () => {
  let j = enter(FRESH, 'verdant');
  assert.deepEqual(ahead(j), ['l1', 'r1']);
  assert.equal(visit(j, 'l1'), null);
  assert.equal(settle(j, 'l2', true), null);
  j = settle(j, 'l1', true)!.journey;
  assert.deepEqual([j.at, j.done], ['l1', ['start', 'l1']]);
  j = visit(j, 'l2')!.journey;
  assert.ok(j.trained);
  j = visit(j, 'l3')!.journey;
  const weak = fightAt(j, 'mid')!;
  assert.ok(weak.strength < fightAt({ ...j, trained: false }, 'mid')!.strength);
  const lost = settle(j, 'mid', false)!;
  assert.deepEqual([lost.told, lost.journey.hearts, lost.journey.at], ['lost-heart', HEARTS - 1, 'l3']);
  const out = settle({ ...j, hearts: 1 }, 'mid', false)!;
  assert.deepEqual([out.told, out.journey.hearts, out.journey.at, out.journey.done, out.journey.realm], ['driven-back', HEARTS, 'start', ['start'], 'verdant']);
  j = settle(j, 'mid', true)!.journey;
  assert.ok(!j.trained);
  // The trader mends a heart for coins, and only a missing one.
  assert.equal(visit(j, 'ul', true, 999)!.coins, 0);
  const hurt = { ...j, hearts: 2 };
  assert.deepEqual([visit(hurt, 'ul', true, HEART_PRICE)!.coins, visit(hurt, 'ul', true, HEART_PRICE)!.journey.hearts], [-HEART_PRICE, 3]);
  assert.equal(visit(hurt, 'ul', true, HEART_PRICE - 1)!.journey.hearts, 2);
});

test('a mystery stop holds the same thing however often it is looked at', () => {
  const kinds = new Set<string>();
  for (let seed = 1; seed < 40; seed++) {
    const j: Journey = { ...enter(FRESH, 'verdant'), at: 'r2', done: ['start', 'r1', 'r2'], seed, hearts: 2 };
    const what = mysteryAt(j, 'r3');
    assert.equal(mysteryAt(j, 'r3'), what);
    kinds.add(what);
    assert.equal(fightsAt(j, 'r3'), what === 'ambush');
    if (what === 'ambush') { assert.equal(visit(j, 'r3'), null); assert.equal(settle(j, 'r3', true)!.coins, PRIZE.battle); }
    else assert.equal(visit(j, 'r3')!.journey.hearts, what === 'heart' ? 3 : 2);
  }
  assert.deepEqual([...kinds].sort(), ['ambush', 'coins', 'heart']);
});

test('saves from elsewhere are cleaned', () => {
  assert.deepEqual(cleanJourney(null), FRESH);
  assert.deepEqual(cleanJourney({ won: ['dunes', 'verdant', 'nowhere'], realm: 'crystal', at: 'mid', hearts: 9, seed: -4 }), { ...FRESH, won: ['verdant', 'dunes'] });
  assert.deepEqual(cleanJourney({ won: ['verdant'], realm: 'swamp', at: 'l2', done: ['l1', 'constructor'], hearts: 2, trained: true, seed: 7 }), { won: ['verdant'], realm: 'swamp', at: 'l2', done: ['start', 'l1', 'l2'], hearts: 2, trained: true, seed: 7 });
});

test('every fight on the map plays on the lanes, with its boss only in the last wave', () => {
  for (const r of REALMS) for (const s of r.stops.filter((x) => isFight(x.kind))) {
    const before = r.stops.find((x) => x.next.includes(s.id))!;
    const f = fightAt({ ...FRESH, realm: r.id, at: before.id }, s.id)!, level = levelOf(f);
    assert.equal(f.boss !== undefined, s.kind === 'boss');
    level.waves.forEach((w, i) => assert.equal(w.some((g) => isBoss(g.id)), s.kind === 'boss' && i === level.waves.length - 1));
    const b = new Battle('campaign', 3, TEAM, undefined, [], undefined, {}, level);
    b.startWave();
    for (let i = 0; i < 300; i++) b.step(1 / 30);
    assert.ok(b.enemies.length > 0, `${r.id} ${s.id}`);
    assert.equal(b.lastWave, level.waves.length);
  }
});
