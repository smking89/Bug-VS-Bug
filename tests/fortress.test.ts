// The fortress's rules: crafting, merging, mounting, the Lab, XP and evolving, and what it does in the arena.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Match } from '../src/game/arena';
import { arenaFort, battled, canEvolve, cleanFort, costOfFort, craftFort, craftGear, creatureLevel, evolve, FRESH_FORT, type Fortress, levelOf, makePower, mergeFort, mightOf, mount, rivalFort, tierAt, winsToNext } from '../src/game/fortress';

const rich = (f: Fortress = FRESH_FORT, wins = 60): Fortress => ({ ...f, wins, mats: { wood: 999, stone: 999, metal: 999, crystal: 999, diamond: 999 } });

test('a new fortress is level 1 and grows with wins', () => {
  assert.equal(levelOf(0), 1); assert.equal(levelOf(2), 2); assert.equal(levelOf(54), 10); assert.equal(levelOf(9999), 10);
  assert.equal(winsToNext(0), 2); assert.equal(winsToNext(54), 0);
  assert.deepEqual([1, 2, 4, 6, 8].map(tierAt), [1, 2, 3, 4, 5]);
});

test('crafting costs materials and needs a fortress that knows the material', () => {
  assert.equal(craftGear(FRESH_FORT, 'lance-2'), null, 'stone needs level 2');
  const f = craftGear(FRESH_FORT, 'lance-1')!;
  assert.equal(f.mats.wood, FRESH_FORT.mats.wood - 8);
  assert.equal(craftGear({ ...FRESH_FORT, mats: { ...FRESH_FORT.mats, wood: 7 } }, 'lance-1'), null);
  const g = craftFort(rich(), 'acid-1')!;
  assert.equal(g.gear['acid-1'], 1); assert.equal(g.mats.wood, 999 - costOfFort('acid-1').wood!);
});

test('two alike merge, and a mounted piece becomes the better one', () => {
  let f = rich(); f = craftFort(f, 'thorn-1')!;
  assert.equal(f.gear['thorn-1'], 2);
  f = mergeFort(f, 'thorn-1')!;
  assert.equal(f.gear['thorn-1'], undefined); assert.equal(f.gear['thorn-2'], 1); assert.equal(f.on.tower1, 'thorn-2');
  assert.equal(mergeFort(f, 'thorn-2'), null);
});

test('slots open with the fortress level and take only what fits', () => {
  const f = { ...craftFort(rich(FRESH_FORT, 0), 'thorn-1')!, wins: 0 };
  assert.equal(mount(f, 'tower2', 'thorn-1'), null, 'second tower from level 3');
  const g = rich(craftFort(craftFort(rich(), 'gate-1')!, 'thorn-1')!);
  assert.equal(mount(g, 'tower1', 'gate-1'), null);
  const both = mount(g, 'tower2', 'thorn-1')!;
  assert.equal(both.on.tower1, 'thorn-1'); assert.equal(both.on.tower2, 'thorn-1');
  // Owned once, a piece moves.
  const one = mount(rich(), 'tower2', 'thorn-1')!;
  assert.equal(one.on.tower1, undefined); assert.equal(one.on.tower2, 'thorn-1');
});

test('the Lab makes a power-up and raises it to level 3', () => {
  let f = rich(); assert.equal(f.lab.quake, undefined);
  for (let i = 1; i <= 3; i++) { f = makePower(f, 'quake')!; assert.equal(f.lab.quake, i); }
  assert.equal(makePower(f, 'quake'), null);
});

test('battles give materials, XP and wins; creatures level up and evolve', () => {
  let f = FRESH_FORT;
  const first = battled(f, { won: true, creatures: ['spitter', 'spitter', ''] });
  assert.equal(first.fort.wins, 1); assert.equal(first.fort.xp.spitter, 30); assert.equal(first.spoils.mats.wood, 6);
  assert.equal(battled(f, { won: false, creatures: ['spitter'] }).fort.wins, 0);
  f = rich();
  for (let i = 0; i < 12; i++) f = battled(f, { won: true, creatures: ['spitter'] }).fort;
  assert.ok(creatureLevel(f.xp.spitter) >= 5);
  assert.equal(canEvolve(f, 'spitter', 1), false, 'needs two spare copies');
  const e = evolve(f, 'spitter', 2)!;
  assert.equal(e.form.spitter, 2); assert.ok(mightOf(e, 'spitter') > mightOf(f, 'spitter'));
  assert.equal(mightOf(FRESH_FORT, 'spitter'), 0.8);
});

test('a save from elsewhere is cleaned', () => {
  const f = cleanFort({ wins: -3, mats: { wood: 1e9, gold: 5 }, gear: { 'thorn-9': 2, 'acid-2': 1 }, on: { tower1: 'acid-2', tower2: 'acid-2', gate: 'acid-2' }, lab: { quake: 9, nuke: 1 }, xp: { spitter: 1e9, '<x>': 5 } });
  assert.equal(f.wins, 0); assert.equal(f.mats.wood, 99999); assert.deepEqual(f.gear, { 'acid-2': 1 }); assert.deepEqual(f.on, { tower1: 'acid-2' });
  assert.deepEqual(f.lab, { quake: 3 }); assert.deepEqual(Object.keys(f.xp), ['spitter']);
  assert.deepEqual(cleanFort(null), FRESH_FORT);
});

const play = (seed: number, fort?: ConstructorParameters<typeof Match>[1]) => {
  const m = new Match(seed, { you: 'stampede', foe: 'sky', ...fort }); m.selfOrders.you = true;
  for (let i = 0; i < 40000 && !m.over; i++) { if (m.phase === 'pick') m.fight(); m.step(0.1); }
  return m;
};

test('without a fortress a match plays exactly as before, and an empty one changes nothing', () => {
  for (const seed of [3, 11, 42]) {
    const a = play(seed), b = play(seed, { fort: {} }), c = play(seed, { fort: { you: { might: {}, all: 1 }, foe: {} } });
    assert.deepEqual(a.log, b.log); assert.deepEqual(a.log, c.log);
  }
});

test('towers shoot once a round and never take the last creature', () => {
  const m = new Match(5, { you: 'stampede', foe: 'sky', fort: { you: { towers: [{ kind: 'thorn', harm: 60 }, { kind: 'acid', harm: 26 }] } } });
  m.fight(); let shots = 0;
  for (let i = 0; i < 80 && m.phase === 'fight'; i++) { m.step(0.1); shots += m.events.filter((e) => e.t === 'tower').length; m.events = []; }
  assert.equal(shots, 2);
  const strong = new Match(5, { you: 'stampede', foe: 'sky', fort: { you: { towers: [{ kind: 'thorn', harm: 1e6 }] } } });
  strong.fight(); for (let i = 0; i < 31; i++) strong.step(0.1);
  assert.ok(strong.units.some((u) => u.side === 'foe'));
});

test('the player and the rival get fortresses worth the same', () => {
  const mine = arenaFort({ ...rich(), xp: { spitter: 400 } }, ['spitter', 'ant-swarm']);
  assert.equal(mine.towers.length, 1); assert.equal(mine.might.spitter, 1); assert.equal(mine.might['ant-swarm'], 0.8);
  assert.equal(rivalFort(mine).all, 0.9); assert.equal(rivalFort(mine, 1).all, 0.8); assert.equal(rivalFort(mine, 5).all, 1);
});
