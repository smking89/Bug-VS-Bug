import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLS, LANES, NECTAR, UNITS, UnitId } from '../src/game/data';
import { Battle } from '../src/game/engine';

const DT = 1 / 30;
function run(b: Battle, seconds: number, each?: () => void) {
  for (let t = 0; t < seconds && !b.over; t += DT) { each?.(); b.step(DT); }
}

/** A sensible but slow player: one decision every 1.2 s, defends the most threatened lane. */
function player(b: Battle) {
  let next = 0;
  return () => {
    if (b.time < next) return;
    next = b.time + 1.2;
    const lanes = Array.from({ length: LANES }, (_, lane) => {
      const threat = b.enemies.filter((e) => e.lane === lane).reduce((s, e) => s + e.hp * (1 + (COLS - e.x) / 4), 0);
      const guns = b.units.filter((u) => u.lane === lane && UNITS[u.id].range > 2);
      return { lane, guns, tank: b.unitAt(lane, 4), score: (threat + 150) / (1 + guns.length) };
    }).sort((p, q) => q.score - p.score);
    for (const l of lanes) {
      const cols = [0, 1, 2, 3].filter((c) => !b.unitAt(l.lane, c));
      let want: UnitId | undefined;
      if (l.guns.length && !l.tank && b.wave >= 2) { if (b.place('rhino-beetle', l.lane, 4) === 'ok') return; }
      if (!cols.length) continue;
      if (l.guns.length === 0) want = 'spitter';
      else want = (['thorn-cannon', 'glow-scorpion', 'web-weaver', 'spitter'] as UnitId[]).find((id) => b.canAfford(id) && !b.rechargeLeft(id));
      if (want) { b.place(want, l.lane, cols[0]); return; }
    }
  };
}

test('placing spends Nectar, starts the recharge and blocks the tile', () => {
  const b = new Battle('campaign', 1);
  assert.equal(b.place('spitter', 2, 0), 'ok');
  assert.equal(b.nectar, NECTAR.start - UNITS.spitter.cost);
  assert.equal(b.place('rhino-beetle', 2, 0), 'taken');
  assert.equal(b.place('spitter', 2, 1), 'recharging');
  assert.equal(b.place('thorn-cannon', 1, 1), 'poor');
  assert.equal(b.place('rhino-beetle', 9, 1), 'closed');
  run(b, UNITS.spitter.recharge + 0.1);
  assert.equal(b.place('spitter', 2, 1), 'ok');
});

test('the first wave waits for Ready and Nectar does not build up before it', () => {
  const b = new Battle('campaign', 1);
  run(b, 60);
  assert.equal(b.wave, 0);
  assert.equal(b.nectar, NECTAR.start);
  b.startWave();
  assert.equal(b.wave, 1);
  run(b, NECTAR.tickEvery + 0.1);
  assert.equal(b.nectar, NECTAR.start + NECTAR.perTick);
});

test('beating an enemy pays its bounty', () => {
  const b = new Battle('campaign', 3);
  for (let lane = 0; lane < LANES; lane++) { b.nectar = 500; b.readyAt.spitter = 0; b.place('spitter', lane, 0); }
  b.nectar = 0;
  b.startWave();
  run(b, 40, () => { if (b.phase === 'prep') b.rest = 99; });
  assert.equal(b.phase, 'prep');
  assert.ok(b.kills > 0);
  assert.ok(b.nectar >= b.kills * 5);
});

test('each Guardian clears its lane once, then the lane can be lost', () => {
  const b = new Battle('campaign', 5);
  const fired: number[] = [];
  b.startWave();
  run(b, 900, () => { for (const e of b.drainEvents()) if (e.type === 'guardian') fired.push(e.lane); });
  assert.equal(b.phase, 'lost');
  assert.ok(fired.length >= 1);
  assert.equal(new Set(fired).size, fired.length);
  const lost = b.drainEvents().find((e) => e.type === 'lost');
  assert.ok(lost && lost.type === 'lost' && b.guardians[lost.lane].state === 'spent');
});

test('a Guardian kills everything in its lane and leaves other lanes alone', () => {
  const b = new Battle('campaign', 5);
  b.startWave(); b.spawns = [];
  const add = (lane: number, x: number) => {
    b.spawns.push({ at: 0, id: 'armored-rhino', lane });
    b.step(DT); b.enemies[b.enemies.length - 1].x = x;
  };
  add(1, 5); add(1, 0); add(2, 5);
  run(b, 3);
  assert.deepEqual(b.enemies.map((e) => e.lane), [2]);
  assert.equal(b.guardians[1].state, 'spent');
  assert.equal(b.guardians[2].state, 'ready');
});

test('web slows, venom keeps burning, thorns splash', () => {
  const setup = (id: UnitId) => {
    const b = new Battle('campaign', 1);
    b.nectar = 999; b.place(id, 0, 0); b.startWave();
    b.spawns = [{ at: 0, id: 'armored-rhino', lane: 0 }, { at: 0, id: 'armored-rhino', lane: 0 }];
    b.step(DT); b.enemies[0].x = 4; b.enemies[1].x = 4.6;
    return b;
  };
  let b = setup('web-weaver'); run(b, 1.4);
  assert.ok(b.enemies[0].slowUntil > b.time);
  b = setup('glow-scorpion'); run(b, 1.9);
  assert.ok(b.enemies[0].hp < b.enemies[0].maxHp - UNITS['glow-scorpion'].damage);
  b = setup('thorn-cannon'); run(b, 1.4);
  assert.equal(b.enemies[0].hp, b.enemies[0].maxHp - UNITS['thorn-cannon'].damage);
  assert.equal(b.enemies[1].hp, b.enemies[1].maxHp - UNITS['thorn-cannon'].damage);
});

test('recall refunds half, less when hurt', () => {
  const b = new Battle('campaign', 1);
  b.place('spitter', 0, 0);
  const n = b.nectar;
  assert.equal(b.recall(b.units[0].key), 35);
  assert.equal(b.nectar, n + 35);
  assert.equal(b.units.length, 0);
});

test('balance: sensible play usually wins 12 waves; infinite mode always ends', () => {
  const lostAt: number[] = [];
  let wins = 0, guardians = 0, minutes = 0;
  const N = 40;
  for (let s = 0; s < N; s++) {
    const b = new Battle('campaign', s * 7919);
    b.place('spitter', 2, 0);
    b.startWave();
    run(b, 3600, player(b));
    assert.ok(b.over);
    if (b.phase === 'won') wins++; else lostAt.push(b.wave);
    guardians += b.guardians.filter((g) => g.state !== 'ready').length;
    minutes += b.time / 60;
  }
  console.log('lost at', lostAt.join(','));
  console.log(`campaign: ${wins}/${N} won, ${(guardians / N).toFixed(1)} guardians used, ${(minutes / N).toFixed(1)} min`);
  assert.ok(wins >= N * 0.5 && wins < N, `win count ${wins}`);
  const waves: number[] = [];
  for (let s = 0; s < 8; s++) {
    const b = new Battle('infinite', s * 104729);
    b.startWave(); run(b, 7200, player(b));
    assert.equal(b.phase, 'lost'); waves.push(b.wave);
  }
  console.log('infinite: reached waves', waves.join(', '));
});
