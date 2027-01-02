// Test packs follow the pack rules: sizes, no creature twice, rarest last, forced God Packs and URs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Creature, type PackId, RANK, roll } from '../src/game/packs';

const POOL: Creature[] = RANK.flatMap((rarity, r) => Array.from({ length: 12 - r * 2 }, (_, i) => ({ id: `${rarity}-${i}`, name: `${rarity} ${i}`, rarity })));
const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

test('packs have the right number of cards, no creature twice, the rarest last', () => {
  const sizes: Record<PackId, [number, number]> = { mini: [1, 3], booster: [1, 5], jumbo: [1, 10], box: [10, 5] };
  for (const pack of Object.keys(sizes) as PackId[]) for (let seed = 1; seed <= 200; seed++) {
    const got = roll(pack, POOL, [], dice(seed));
    assert.equal(got.packs.length, sizes[pack][0]);
    for (const p of got.packs) {
      assert.equal(p.cards.length, sizes[pack][1]);
      assert.equal(new Set(p.cards.map((c) => c.creature)).size, p.cards.length);
      assert.equal(p.best, p.cards[p.cards.length - 1].rarity);
      for (const c of p.cards) { assert.equal(c.tradable, false); assert.equal(POOL.find((x) => x.id === c.creature)?.rarity, c.rarity); }
    }
  }
});
test('card numbers are new, and copies are counted', () => {
  const first = roll('jumbo', POOL, [], dice(7)).packs[0].cards, second = roll('jumbo', POOL, first, dice(8)).packs[0].cards;
  assert.equal(new Set([...first, ...second].map((c) => c.id)).size, 20);
  for (const c of second) assert.equal(c.fresh, !first.some((f) => f.creature === c.creature));
});
test('a forced God Pack is all SSR and UR, a forced UR is there', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const god = roll('booster', POOL, [], dice(seed), 'god').packs[0];
    assert.ok(god.god && god.cards.every((c) => c.rarity === 'SSR' || c.rarity === 'UR'));
    assert.equal(roll('mini', POOL, [], dice(seed), 'UR').packs[0].best, 'UR');
  }
});
test('boosters are mostly common: about one SSR or better in eight', () => {
  let high = 0;
  for (let seed = 1; seed <= 4000; seed++) if (RANK.indexOf(roll('booster', POOL, [], dice(seed * 31)).packs[0].best) >= 3) high++;
  assert.ok(high > 400 && high < 800, `${high} of 4000`);
});
