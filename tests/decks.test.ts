// Decks for the arena duel: the shape, the checks and what a save keeps of them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GUARDIAN_IDS, UNITS } from '../src/game/data';
import { groupFor, autoDeck, cleanDecks, cleanFormation, DECK_POWERS, deckFrom, deckNotes, deckPower, deckReady, emptyDeck, firstEmpty, GROUP, groupOf, inSlot, put, REGROWS, ROYAL_IDS, STARTER_DECKS } from '../src/game/decks';

const name = (n: unknown) => (typeof n === 'string' ? n.trim().slice(0, 16) : '');

test('starter decks are complete and hold only things the game knows', () => {
  for (const s of STARTER_DECKS) {
    const d = deckFrom(s);
    assert.ok(deckReady(d), s.name);
    assert.equal(new Set(d.creatures).size, 6, s.name);
    for (const id of d.creatures) assert.ok(id in UNITS, id);
    assert.ok(GUARDIAN_IDS.includes(d.apex as never), d.apex);
    assert.ok(ROYAL_IDS.includes(d.royal), d.royal);
    for (const p of d.powerups) assert.ok(DECK_POWERS.includes(p) && deckPower(p), p);
    // A starter may lean one way (the Swarm has no shield), but it is never short of a card.
    assert.ok(!deckNotes(d).some((n) => /empty|No Apex|No Royal/.test(n)), s.name);
  }
  assert.deepEqual(deckNotes(deckFrom(STARTER_DECKS[2])), []);
  for (const id of REGROWS) assert.ok(id in UNITS, id);
});

test('group sizes: a leader with two helpers, one helper, or alone', () => {
  assert.deepEqual([groupOf('N'), groupOf('R'), groupOf('SR'), groupOf('SSR'), groupOf('UR')], [3, 3, 2, 2, 1]);
  assert.equal(groupOf('?'), 1);
  assert.deepEqual([groupFor('ant-swarm', 'N'), groupFor('rhino-beetle', 'R'), groupFor('jadehorn', 'UR')], [3, 2, 1]);
  assert.equal(Object.keys(GROUP).length, 5);
});

test('a card put in a second slot changes places instead of doubling', () => {
  let d = deckFrom(STARTER_DECKS[0]);
  const [a, b] = d.creatures;
  d = put(d, { kind: 'creature', i: 1 }, a);
  assert.deepEqual(d.creatures.slice(0, 2), [b, a]);
  d = put(d, { kind: 'creature', i: 0 }, '');
  assert.equal(firstEmpty(d, 'creature'), 0);
  assert.ok(!deckReady(d));
  assert.equal(deckNotes(d)[0], '1 empty slot');
  d = put(put(d, { kind: 'apex', i: 0 }, 'frost'), { kind: 'royal', i: 0 }, '');
  assert.equal(inSlot(d, { kind: 'apex', i: 0 }), 'frost');
  assert.ok(deckNotes(d).includes('No Royal'));
});

test('the helper says what a deck is missing', () => {
  const d = { ...emptyDeck('x'), creatures: ['spitter', 'leaf-archer', 'needle-mosquito', '', '', ''] };
  const notes = deckNotes(d);
  for (const n of ['6 empty slots', 'No Apex', 'No shield in front', 'No healer', 'Nothing comes back']) assert.ok(notes.includes(n), n);
  assert.ok(!notes.includes('No shooter'));
});

test('a save keeps only decks that make sense', () => {
  const fresh = cleanDecks(undefined, name);
  assert.equal(fresh.length, 3);
  assert.ok(deckReady(fresh[0]));
  const kept = cleanDecks([{ name: '  Mine  ', creatures: ['spitter', 'spitter', 'constructor', 7, 'rhino-beetle'], royal: 'royal-cat', apex: 'gold', powerups: ['nuke', 'wizard', 'grave-call', 'mutiny'], formation: 'wedge' }, null, 'x'], name);
  assert.equal(kept.length, 1);
  assert.deepEqual(kept[0], { name: 'Mine', creatures: ['spitter', '', '', '', 'rhino-beetle', ''], royal: '', apex: 'gold', powerups: ['nuke', '', 'grave-call'], formation: 'wedge' });
  assert.equal(cleanDecks(Array(20).fill({ name: 'a' }), name).length, 6);
});

test('a drawn formation is three lines of points inside the player half', () => {
  assert.equal(cleanFormation('circle'), null);
  assert.equal(cleanFormation([[], [], []]), null);
  assert.deepEqual(cleanFormation([[[0.1, 0.2], [2, 0], ['a', 1]], [], [[1, 1]]]), [[[0.1, 0.2]], [], [[1, 1]]]);
  assert.equal(cleanFormation('pincer'), 'pincer');
});

test('AutoDeck builds a full, balanced deck from owned cards and differs on a second press', () => {
  const all = Object.keys(UNITS), rarity = (id: string) => (UNITS as Record<string, { rarity?: string }>)[id]?.rarity ?? 'R';
  const own = { creatures: all, apex: ['gold', 'frost', 'moss'], rarity };
  let d = deckFrom(STARTER_DECKS[0], 'Mine');
  d.formation = 'wedge';
  for (let i = 0; i < 40; i++) {
    const next = autoDeck(own, d);
    assert.ok(deckReady(next));
    assert.equal(new Set(next.creatures).size, 6);
    assert.ok(own.apex.includes(next.apex));
    assert.ok(ROYAL_IDS.includes(next.royal));
    assert.equal(new Set(next.powerups).size, 3);
    const notes = deckNotes(next);
    for (const n of ['No shield in front', 'No shooter', 'No healer', 'Nothing comes back']) assert.ok(!notes.includes(n), `${n}: ${next.creatures}`);
    assert.notDeepEqual([...next.creatures].sort(), [...d.creatures].sort());
    assert.equal(next.name, 'Mine');
    assert.equal(next.formation, 'wedge');
    d = next;
  }
});

test('AutoDeck works with too few cards and never invents one', () => {
  const rarity = () => 'N';
  const few = autoDeck({ creatures: ['spitter', 'spitter', 'ant-swarm', 'no-such-bug'], apex: [], rarity }, emptyDeck('x'));
  assert.deepEqual([...few.creatures].sort(), ['', '', '', '', 'ant-swarm', 'spitter']);
  assert.equal(few.apex, '');
  assert.ok(!deckReady(few));
  const none = autoDeck({ creatures: [], apex: [], rarity }, emptyDeck('x'));
  assert.deepEqual(none.creatures, ['', '', '', '', '', '']);
  assert.equal(none.powerups.filter(Boolean).length, 3);
});
