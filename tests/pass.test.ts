// The Kingdom Pass: levels, what the free track gives, quests, and what a save keeps of it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BATTLE_CAP, battle, claim, cleanPass, current, dailyQuests, daysLeft, freeReward, freshPass, intoLevel, LEVEL_POINTS, levelAt, PASS_LEVELS, premiumReward, SEASON_DAYS, waiting, WEEKLY } from '../src/game/pass';

const DAY = 86_400_000, T0 = Date.UTC(2027, 0, 4, 12);

test('forty levels, each with a free reward; the free track is the only one with packs, coins and the creature', () => {
  const free = Array.from({ length: PASS_LEVELS }, (_, i) => freeReward(i + 1));
  assert.ok(free.every((r) => r.length >= 1));
  const all = free.flat(), n = (type: string, kind?: string) => all.filter((r) => r.type === type && (!kind || (r as { kind?: string }).kind === kind)).length;
  assert.deepEqual([n('pack', 'mini'), n('pack', 'booster'), n('pack', 'jumbo'), n('creature'), n('board'), n('coat')], [8, 6, 2, 1, 1, 1]);
  assert.equal(all.reduce((sum, r) => sum + (r.type === 'crystals' ? r.n : 0), 0), 40);
  assert.equal(all.reduce((sum, r) => sum + (r.type === 'coins' ? r.n : 0), 0), 1900);
  assert.deepEqual(freeReward(14), [{ type: 'creature' }]);
  // Premium is looks and Crystals only.
  for (let l = 1; l <= PASS_LEVELS; l++) assert.ok(!/pack|coin|creature/i.test(`${premiumReward(l).text} ${premiumReward(l).note}`), `level ${l}`);
  assert.equal(premiumReward(40).note, 'UR skin');
});

test('levels come every 200 points and stop at 40', () => {
  assert.deepEqual([levelAt(0), levelAt(199), levelAt(200), levelAt(2460), levelAt(999999)], [0, 0, 1, 12, 40]);
  assert.deepEqual([intoLevel(2460), intoLevel(8000)], [60, LEVEL_POINTS]);
});

test('a battle pays points, more for a win, and stops paying at the day\'s cap; quests still pay', () => {
  let s = freshPass(T0);
  const lost = battle(s, { won: false }, T0);
  assert.equal(lost.gained, 10);
  let total = 0;
  for (let i = 0; i < 30; i++) { const r = battle(s, { won: true }, T0 + i); s = r.pass; total += r.gained; }
  assert.equal(s.day.battle, BATTLE_CAP);
  const quests = dailyQuests(0).filter((q) => q.on === 'play' || q.on === 'win'), weekly = WEEKLY.filter((q) => q.on === 'play' || q.on === 'win');
  assert.equal(total, BATTLE_CAP + quests.reduce((a, q) => a + q.points, 0) + weekly.reduce((a, q) => a + q.points, 0));
  assert.equal(s.points, total);
  // The next day battles pay again, and the daily quests are new.
  const next = battle(s, { won: true }, T0 + DAY);
  assert.equal(next.pass.day.n, 1);
  assert.ok(next.gained >= 20);
  assert.deepEqual(next.pass.week.done, s.week.done);
});

test('every quest is paid once, and finishing daily quests counts toward the weekly one', () => {
  let s = freshPass(T0), paid: string[] = [];
  for (let d = 0; d < 6; d++) for (let i = 0; i < 4; i++) {
    const r = battle(s, { won: true, duel: i % 2 === 0, map: i % 2 === 1 }, T0 + d * DAY + i);
    s = r.pass; paid.push(...r.finished.map((q) => `${d}-${q.id}`));
  }
  assert.equal(new Set(paid).size, paid.length);
  assert.ok(s.week.done.includes('w-daily-5'));
  for (let d = 0; d < 12; d++) { const q = dailyQuests(d); assert.equal(new Set(q.map((x) => x.id)).size, 3); }
});

test('a level is collected once, only when reached; packs are kept as owed', () => {
  let s = { ...freshPass(T0), points: 5 * LEVEL_POINTS + 10 };
  assert.deepEqual(waiting(s), [1, 2, 3, 4, 5]);
  assert.equal(claim(s, 6, T0), null);
  assert.equal(claim(s, 0, T0), null);
  const one = claim(s, 1, T0)!;
  assert.deepEqual(one.rewards, [{ type: 'pack', kind: 'mini' }]);
  assert.equal(one.pass.owed.mini, 1);
  assert.equal(claim(one.pass, 1, T0), null);
  s = one.pass;
  for (const l of [2, 3, 4, 5]) s = claim(s, l, T0)!.pass;
  assert.deepEqual(waiting(s), []);
  assert.deepEqual(s.claimed, [1, 2, 3, 4, 5]);
});

test('the season lasts six weeks, then a new one starts and owed packs are kept', () => {
  const s = { ...freshPass(T0), points: 900, claimed: [1, 2], owed: { mini: 2, booster: 1, jumbo: 0 } };
  assert.equal(daysLeft(s, T0 + 19 * DAY), 23);
  assert.equal(current(s, T0 + (SEASON_DAYS - 1) * DAY).points, 900);
  const over = current(s, T0 + SEASON_DAYS * DAY);
  assert.deepEqual([over.points, over.claimed, over.owed], [0, [], { mini: 2, booster: 1, jumbo: 0 }]);
});

test('a save keeps only a pass that makes sense', () => {
  assert.deepEqual(cleanPass(null, T0), freshPass(T0));
  assert.deepEqual(cleanPass({ season: 'other', start: T0 - DAY, points: 4000 }, T0).points, 0);
  const odd = cleanPass({ season: 's1-frostfall', start: T0 - DAY, points: 650.9, claimed: [1, 1, 3, 9, 'x', -2], day: { n: 1, battle: 1e9, count: { win: 3, hack: 5 }, done: ['nope', dailyQuests(1)[0].id] }, week: { n: 0, count: { play: 'a' }, done: ['w-win-10', 'w-win-10'] }, owed: { mini: -1, booster: 2.7 }, creature: 'yes' }, T0);
  assert.deepEqual([odd.points, odd.claimed, odd.day.battle, odd.day.count, odd.day.done, odd.week.done, odd.owed, odd.creature], [650, [1, 3], BATTLE_CAP, { win: 3 }, [dailyQuests(1)[0].id], ['w-win-10'], { mini: 0, booster: 2, jumbo: 0 }, false]);
  // A clock set back does not keep a pass from the future.
  assert.equal(cleanPass({ season: 's1-frostfall', start: T0 + DAY, points: 4000 }, T0).points, 0);
});
