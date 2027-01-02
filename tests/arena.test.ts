// The arena duel's rules, played without a screen: matches end, stay fair, and follow the graveyard and deck rules.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type ArenaDeck, DECKS, FH, FLOOR, FW, formationOf, HEARTS, kindOf, linesOf, Match, MID, SHAPES, APEX_DOES, APEX_ID } from '../src/game/arena';
import { BUGS, GUARDIAN_IDS } from '../src/game/data';

/** Plays a whole match with both sides picking by themselves. */
function play(seed: number, decks: ConstructorParameters<typeof Match>[1] = {}, shape: keyof typeof SHAPES = 'rows') {
  const m = new Match(seed, decks); m.selfOrders.you = true;
  let most = 0, steps = 0;
  while (m.phase !== 'over' && steps++ < 60 * 60 * 12) {
    if (m.phase === 'pick') { while (m.steps.length) m.choose(m.auto('you', m.steps[0])); m.shape(SHAPES[shape]); m.fight(); }
    m.step(1 / 30); most = Math.max(most, m.units.length); m.events.length = 0;
  }
  return { m, most };
}

test('matches end, and neither side nor the first round decides them', () => {
  const names = Object.keys(DECKS), shapes = Object.keys(SHAPES) as (keyof typeof SHAPES)[];
  let won = 0, first = 0, n = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const { m } = play(seed * 7919, { you: names[seed % 3], foe: names[(seed >> 2) % 3] }, shapes[(seed >> 1) % 3]);
    assert.equal(m.phase, 'over', `match ${seed} never ended`);
    assert.ok(m.hearts.you === 0 || m.hearts.foe === 0);
    assert.ok(m.log.length >= HEARTS && m.log.length <= 12, `match ${seed} took ${m.log.length} rounds`);
    n++; if (m.over!.who === 'you') won++; if (m.log[0].who === m.over!.who) first++;
  }
  assert.ok(won / n > 0.35 && won / n < 0.7, `you win ${Math.round((won / n) * 100)}%`);
  assert.ok(first / n < 0.8, `the first round's winner wins ${Math.round((first / n) * 100)}%`);
});

test('the fallen stay in the graveyard, and a card that regrows gets up once', () => {
  const m = new Match(5, { you: 'stampede', foe: 'ambush' });
  while (m.steps.length) m.choose(0);
  m.fight();
  const start = { you: m.roster.you.length, foe: m.roster.foe.length };
  while (m.phase === 'fight') m.step(1 / 30);
  for (const s of ['you', 'foe'] as const) {
    assert.equal(m.roster[s].length + m.grave[s].length, start[s], 'nobody is lost or doubled');
    assert.ok(m.grave[s].every((r) => !kindOf(r.kind)!.regen || r.regenUsed), 'ants go to the graveyard only after their second fall');
  }
  assert.ok(m.grave.you.length + m.grave.foe.length > 0);
});

test('offers are three different cards of the deck, and later picks may hold one of its power-ups', () => {
  const deck: ArenaDeck = { name: 'Mine', creatures: ['blade-mantis', 'leaf-archer', '', 'frost-moth', 'steel-stag', 'nope', 'ladybug-medic'], powerups: ['earthquake', 'mutiny', ''] };
  const m = new Match(9, { you: deck });
  for (let i = 0; i < 300; i++) {
    const o = m.offers('you', i % 3);
    assert.equal(new Set(o).size, 3);
    for (const k of o) assert.ok(k === 'quake' || (deck.creatures.includes(k) && kindOf(k)), `${k} is not in the deck`);
  }
  assert.equal(play(31, { you: deck }).m.phase, 'over');
});

test('every creature of the game has arena numbers, and a card of any rarity is worth about the same', () => {
  for (const id of Object.keys(BUGS)) {
    const k = kindOf(id)!;
    assert.ok(k && k.hp > 10 && k.group >= 1 && k.group <= 5 && (k.dmg > 0 || k.heal), id);
    if (!k.heal && !k.hero) { const worth = k.group * k.hp * (k.dmg / k.cd); assert.ok(worth > 2500 && worth < 12000, `${id} is worth ${Math.round(worth)}`); }
  }
  assert.equal(kindOf('nobody'), null);
});

test('a saved formation comes back as the same lines, on your half', () => {
  const lines = SHAPES.wedge!, saved = formationOf(lines), back = linesOf(saved)!;
  for (const [i, l] of lines.entries()) for (const [j, [x, y]] of l.entries()) { assert.ok(Math.abs(back[i][j][0] - x) < 0.5 && Math.abs(back[i][j][1] - y) < 0.5); assert.ok(saved[i][j][1] >= 0 && saved[i][j][1] <= 1); }
  const m = new Match(3, { you: { name: 'x', creatures: DECKS.sky.creatures, formation: saved } });
  assert.ok(m.units.filter((u) => u.side === 'you').every((u) => u.y >= MID + 24 && u.y <= FH && u.x >= 0 && u.x <= FW));
  assert.ok(m.units.filter((u) => u.side === 'foe').every((u) => u.y <= MID - 24));
});

test('a big army waits behind and steps in, and the floor stays cheap to step', () => {
  const m = new Match(4, { you: 'stampede', foe: 'sky' });
  for (const s of ['you', 'foe'] as const) for (const k of m.deck[s].creatures) m.add(s, k, 18);
  m.fight();
  assert.equal(m.units.length, FLOOR * 2, 'the floor holds at most 12 a side');
  assert.ok(m.bench.you.length > 50);
  const t = performance.now();
  for (let i = 0; i < 120 && m.phase === 'fight'; i++) m.step(1 / 60);
  assert.ok((performance.now() - t) / 120 < 4, 'a step takes under 4 ms');
});

test('a Royal leads one side: it boosts, takes one order at a time, and the boost ends when it falls', () => {
  const m = new Match(9, { you: { ...DECKS.stampede, royal: 'royal-ant', apex: '' }, foe: { ...DECKS.sky, royal: '', apex: '' } });
  assert.equal(m.roster.you.filter((r) => kindOf(r.kind)!.royal).length, 1);
  assert.equal(m.roster.foe.filter((r) => kindOf(r.kind)!.royal).length, 0);
  assert.equal(m.boost('you'), 'more');
  assert.equal(m.size('ant-swarm', 'you'), kindOf('ant-swarm')!.group + 1, 'the Ant Queen adds one to the first card of a round');
  m.choose(0);
  assert.equal(m.size('ant-swarm', 'you'), kindOf('ant-swarm')!.group);
  assert.equal(m.command('you', 'charge'), false, 'no orders before the fight');
  m.fight(); m.step(1 / 30);
  assert.equal(m.command('you', 'charge'), true);
  assert.equal(m.command('you', 'hold'), false, 'the order recharges');
  assert.equal(m.order.you, 'charge');
  for (let i = 0; i < 30 * 5; i++) m.step(1 / 30);
  assert.equal(m.order.you, null);
  const r = m.royalUnit('you'); if (r) { r.hp = 0; m.step(1 / 30); }
  assert.equal(m.boost('you'), null); assert.equal(m.canOrder('you'), false);
});

test('an Apex arrives once, late, makes its move and leaves after that fight', () => {
  for (const g of GUARDIAN_IDS) {
    const m = new Match(5, { you: { ...DECKS.stampede, royal: '', apex: g }, foe: { ...DECKS.ambush, royal: '', apex: '' } }); let came = 0, moved = 0, round = 0, steps = 0;
    while (m.phase !== 'over' && steps++ < 400000) {
      if (m.phase === 'pick') { assert.ok(!m.roster.you.some((r) => kindOf(r.kind)!.apex), 'no Apex between fights'); while (m.steps.length) m.choose(m.auto('you', m.steps[0])); m.fight(); }
      m.step(1 / 30);
      for (const e of m.events) { if (e.t === 'apex') { came++; round = m.round; } if (e.t === 'move') moved++; }
      m.events.length = 0;
    }
    assert.equal(m.phase, 'over'); assert.ok(came <= 1 && moved <= came, g);
    if (came) assert.ok(round >= 2, `${g} came in round ${round}`);
    assert.ok(kindOf(APEX_ID + g)!.apex === g && APEX_DOES[g]);
  }
});
