import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUGS, ENEMIES, isBoss } from '../src/game/data';
import { kindOf, Match } from '../src/game/arena';
import { ahead, AGAIN, cleanJourney, enter, fightAt, fightsAt, FRESH, GOALS, goalsMet, HEART_PRICE, HEARTS, isFight, type Journey, kingdomOpen, KINGDOMS, mysteryAt, PRIZE, realmOpen, REALMS, realmsOf, reportOf, settle, shutBy, starsAt, starsIn, starsMost, starTotal, visit } from '../src/game/kingdoms';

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
      assert.ok(s.x > 0.08 && s.x < 0.92 && s.y > 0.08 && s.y < 0.92, `${r.id} ${s.id}`);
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
  assert.deepEqual(cleanJourney({ won: ['verdant'], realm: 'swamp', at: 'l2', done: ['l1', 'constructor'], hearts: 2, trained: true, seed: 7, stars: { 'verdant/l1': 4, 'verdant/l2': 3, 'verdant/mid': 9, 'nowhere/l1': 2, constructor: 1 } }),
    { won: ['verdant'], realm: 'swamp', at: 'l2', done: ['start', 'l1', 'l2'], hearts: 2, trained: true, seed: 7, stars: { 'verdant/l1': 4 } });
});

test('every fight on the map is a duel in the arena against the realm\'s own creatures', () => {
  for (const r of REALMS) {
    assert.ok(r.army.length === 5 && r.army.every((id) => id in BUGS) && r.chief in BUGS && kindOf(`chief:${r.chief}`)!.hero, r.id);
    for (const s of r.stops.filter((x) => isFight(x.kind))) {
      const before = r.stops.find((x) => x.next.includes(s.id))!;
      const f = fightAt({ ...FRESH, realm: r.id, at: before.id }, s.id)!;
      assert.ok(f.army.length >= 3 && kindOf(f.leader)?.hero, `${r.id} ${s.id}`);
      assert.equal(f.leader === r.boss, s.kind === 'boss');
      const m = new Match(7, { you: 'stampede', foe: { name: f.name, creatures: f.army }, rival: f });
      assert.ok(m.roster.foe.some((x) => x.kind === f.leader) && m.roster.foe.every((x) => x.kind === f.leader || r.army.includes(x.kind)));
      assert.equal(m.strength, f.strength);
    }
  }
  // The duel's own count becomes the five goals.
  assert.deepEqual(goalsMet(reportOf({ won: true, hearts: 3, alive: 6, fallen: 6, leader: true, seconds: 60 })), [true, true, true, true, true]);
  assert.deepEqual(goalsMet(reportOf({ won: true, hearts: 2, alive: 3, fallen: 9, leader: false, seconds: 95 })), [true, false, false, false, false]);
  assert.deepEqual(goalsMet(reportOf({ won: false, hearts: 0, alive: 9, fallen: 2, leader: true, seconds: 40 })), [false, false, false, false, false]);
});

test('each kingdom has its own realms, and opens when the one before it is won', () => {
  assert.deepEqual(realmsOf('insect').map((r) => r.id), ['verdant', 'swamp', 'crystal', 'volcanic']);
  assert.deepEqual(realmsOf('arachnid').map((r) => r.id), ['webbed', 'dunes']);
  assert.deepEqual(realmsOf('reptile'), []);
  assert.ok(kingdomOpen(FRESH, 'insect') && !kingdomOpen(FRESH, 'arachnid') && !kingdomOpen(FRESH, 'reptile'));
  const all = { won: REALMS.map((r) => r.id) };
  assert.ok(kingdomOpen({ won: ['verdant', 'swamp', 'crystal', 'volcanic'] }, 'arachnid') && !kingdomOpen(all, 'reptile'));
  // Every plaza is on its map, and no two names of a map share a height.
  for (const spots of [Object.values(KINGDOMS), realmsOf('insect'), realmsOf('arachnid')]) {
    for (const s of spots) assert.ok(s.x > 0.2 && s.x < 0.8 && s.y > 0.1 && s.y < 0.9);
    spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => assert.ok(Math.abs(a.y - b.y) > 0.12)));
  }
});

test('fights are rated with up to five stars, and the best is kept for good', () => {
  assert.equal(GOALS.length, 5);
  for (const r of REALMS) assert.equal(starsMost(r.id), 25, r.id);
  assert.deepEqual(starTotal(FRESH), { won: 0, most: 150 });
  assert.deepEqual([starTotal(FRESH, 'insect').most, starTotal(FRESH, 'arachnid').most, starTotal(FRESH, 'reptile').most], [100, 50, 0]);
  let j = enter(FRESH, 'verdant');
  const all = settle(j, 'l1', { won: true, clean: true, half: true, quick: true, leader: true })!;
  assert.deepEqual([all.fight!.stars, all.fight!.goals, all.fight!.best], [5, [true, true, true, true, true], true]);
  const some = settle(j, 'l1', { won: true, clean: true, half: true, quick: false, leader: false })!;
  assert.deepEqual([some.fight!.stars, some.fight!.goals], [3, [true, true, true, false, false]]);
  assert.equal(settle(j, 'l1', true)!.fight!.stars, 1);
  // A heart lost on the way costs that star in every later fight of the journey.
  assert.deepEqual(settle({ ...j, hearts: 2 }, 'l1', { won: true, clean: false, half: true, quick: true, leader: true })!.fight!.goals, [true, false, true, true, true]);
  const lost = settle(j, 'l1', { won: false, clean: true, half: true, quick: true, leader: true })!;
  assert.deepEqual([lost.fight!.stars, lost.journey.stars], [0, {}]);
  j = some.journey;
  assert.equal(starsAt(j, 'verdant', 'l1'), 3);
  // Driven back, the stars stay; a worse fight later does not lower them, a better one raises them.
  const out = settle({ ...j, at: 'l3', hearts: 1 }, 'mid', false)!;
  assert.deepEqual([out.told, out.journey.stars], ['driven-back', { 'verdant/l1': 3 }]);
  const worse = settle(out.journey, 'l1', true)!;
  assert.deepEqual([worse.fight!.best, starsAt(worse.journey, 'verdant', 'l1')], [false, 3]);
  const better = settle(out.journey, 'l1', { won: true, clean: true, half: true, quick: true, leader: false })!;
  assert.deepEqual([better.fight!.best, starsAt(better.journey, 'verdant', 'l1'), starsIn(better.journey, 'verdant')], [true, 4, 4]);
  // Winning the realm keeps them too.
  const end = settle({ ...better.journey, at: 'ur' }, 'boss', { won: true, clean: true, half: false, quick: false, leader: true })!;
  assert.deepEqual([end.told, end.journey.realm, end.journey.stars], ['realm-won', null, { 'verdant/l1': 4, 'verdant/boss': 3 }]);
  assert.deepEqual(starTotal(end.journey, 'insect'), { won: 7, most: 100 });
});
