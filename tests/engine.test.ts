import { armsOf } from '../src/game/arms';
import { type Gear, chargeOf, moveGear, type Outfit, roomFor, better, equip, fitted, mergeGear, refit } from '../src/game/gear';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BugId, BUGS, COLS, formOf, GUARDIAN_IDS, type GuardianId, GUARDIANS, HYBRIDS, isHybrid, LANES, LEVEL_POWER, NECTAR, type Power, RECIPES, TEAM_SIZE, UNIT_ORDER, UNITS, type EnemyId, UnitId } from '../src/game/data';
import { matchup, STRONG_AGAINST, TYPES, WEATHERS, weatherBoost } from '../src/game/types';
import { Battle } from '../src/game/engine';
import { LESSONS } from '../src/game/lessons';
import { clean, cleanName } from '../src/save';

const DT = 1 / 30;
function run(b: Battle, seconds: number, each?: () => void) {
  for (let t = 0; t < seconds && !b.over; t += DT) { each?.(); b.step(DT); }
}

/** A sensible but slow player: one decision every 1.2 s, defends the most threatened lane. */
function player(b: Battle, merges = true) {
  let next = 0;
  return () => {
    if (b.time < next) return;
    next = b.time + 1.2;
    if (merges) {
      if (b.wave > 1) { const i = b.powers.findIndex((p) => p?.id === 'auto-merge'); if (i >= 0) b.usePower(i); }
      for (const u of b.units) {
        const mate = b.partnersOf(u).find((m) => m.lane === u.lane && m.col > u.col);
        if (mate && b.units.filter((v) => v.lane === u.lane && BUGS[v.id].range > 2).length > 2) { b.merge(u.key, mate.key); return; }
      }
    }
    // One Firefly at the back of each guarded lane, early on.
    if (merges && b.wave <= 6) {
      const lane = b.units.filter((u) => u.id === 'spitter' || u.id === 'thorn-cannon' || u.id === 'web-weaver').map((u) => u.lane).find((l) => !b.unitAt(l, 0) && !b.enemies.some((e) => e.lane === l && e.x < 4));
      if (lane !== undefined && b.place('nectar-firefly', lane, 0) === 'ok') return;
    }
    const lanes = Array.from({ length: LANES }, (_, lane) => {
      const threat = b.enemies.filter((e) => e.lane === lane).reduce((s, e) => s + e.hp * (1 + (COLS - e.x) / 4), 0);
      const guns = b.units.filter((u) => u.lane === lane && BUGS[u.id].range > 2);
      return { lane, guns, tank: b.unitAt(lane, 4), score: (threat + 150) / (1 + guns.length) };
    }).sort((p, q) => q.score - p.score);
    for (const l of lanes) {
      const cols = [0, 1, 2, 3].filter((c) => !b.unitAt(l.lane, c));
      let want: UnitId | undefined;
      if (l.guns.length && !l.tank && b.wave >= 2) { if (b.place('rhino-beetle', l.lane, 4) === 'ok') return; }
      if (!cols.length) continue;
      if (l.guns.length === 0) want = 'spitter';
      else want = (['thorn-cannon', 'glow-scorpion', 'web-weaver', 'spitter'] as UnitId[]).find((id) => b.canAfford(id) && !b.rechargeLeft(id));
      if (want) { b.place(want, l.lane, cols[merges && cols.length > 1 ? 1 : 0]); return; }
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
    b.nectar = 999; b.weather = 'fog'; b.place(id, 0, 0); b.startWave();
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

test('type chart: nothing is strong both ways, every type has a use and a weakness', () => {
  for (const a of TYPES) {
    assert.ok(STRONG_AGAINST[a].length >= 2, a);
    assert.ok(TYPES.some((b) => STRONG_AGAINST[b].includes(a)), `${a} has no weakness`);
    for (const b of STRONG_AGAINST[a]) assert.ok(!STRONG_AGAINST[b].includes(a), `${a} and ${b}`);
  }
  assert.equal(matchup(['volcanic'], ['forest']), 1.5);
  assert.equal(matchup(['forest'], ['volcanic']), 0.67);
  assert.equal(matchup(['forest', 'water'], ['volcanic']), 1.5);
});

test('weather helps, hurts mildly, and every kind appears before one repeats', () => {
  assert.equal(weatherBoost('rain', ['water']), 1.25);
  assert.equal(weatherBoost('rain', ['volcanic']), 0.9);
  assert.equal(weatherBoost('rain', ['volcanic', 'swamp']), 1.25);
  const b = new Battle('infinite', 11);
  const seen: string[] = [];
  for (let i = 0; i < 14; i++) { b.startWave(); b.spawns = []; b.step(DT); for (const e of b.drainEvents()) if (e.type === 'weather') seen.push(e.weather); }
  assert.equal(new Set(seen.slice(0, 7)).size, 7);
  assert.equal(new Set([...seen, 'clear']).size, WEATHERS.length);
  for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1]);
});

test('merging: evolve, hybrids, and pairs that refuse', () => {
  const b = new Battle('campaign', 1);
  const put = (id: UnitId, lane: number, col: number) => {
    b.nectar = 999; b.readyAt[id] = 0; assert.equal(b.place(id, lane, col), 'ok');
    return b.unitAt(lane, col)!;
  };
  b.merge(put('spitter', 0, 0).key, put('spitter', 0, 1).key);
  let u = b.unitAt(0, 1)!;
  assert.equal(b.units.length, 1);
  assert.equal(u.level, 2);
  assert.equal(u.maxHp, Math.round(UNITS.spitter.hp * LEVEL_POWER[2]));
  assert.equal(b.merge(put('spitter', 0, 0).key, u.key), false); // levels differ
  assert.equal(b.merge(put('ant-swarm', 1, 0).key, put('spitter', 1, 1).key), false);
  b.testNew = true; // Also those that aren't painted yet.
  for (const [p, q, h] of RECIPES) {
    b.units = [];
    b.merge(put(p, 2, 0).key, put(q, 2, 1).key);
    u = b.unitAt(2, 1)!;
    assert.equal(u.id, h);
    assert.equal(b.refundFor(u), Math.floor((UNITS[p].cost + UNITS[q].cost) / 10) * 5);
  }
  assert.equal(b.discovered.length, Object.keys(HYBRIDS).length);
});

test('shop bugs have three stages, hybrids two, and the last stage gains its ability', () => {
  const b = new Battle('campaign', 1);
  const make = (col: number, id: BugId, level: number) => {
    b.nectar = 999; b.readyAt.spitter = 0; b.place('spitter', 0, col);
    return Object.assign(b.unitAt(0, col)!, { id, level });
  };
  assert.deepEqual(b.mergeResult(make(0, 'spitter', 2), make(1, 'spitter', 2)), { id: 'spitter', level: 3 });
  assert.equal(b.mergeResult(make(2, 'spitter', 3), make(3, 'spitter', 3)), null);
  assert.deepEqual(b.mergeResult(make(4, 'scorpwasp', 1), make(5, 'scorpwasp', 1)), { id: 'scorpwasp', level: 2 });
  assert.equal(b.mergeResult(make(6, 'scorpwasp', 2), make(7, 'scorpwasp', 2)), null);
  assert.equal(formOf('spitter', 3).name, 'Inferno Hornet');
  assert.ok(formOf('spitter', 3).splash && !formOf('spitter', 2).splash);
  const names = [...UNIT_ORDER, ...Object.keys(HYBRIDS)].flatMap((id) => [1, 2, 3].filter((n) => n < 3 || !isHybrid(id as BugId)).map((n) => formOf(id as BugId, n).name));
  assert.equal(new Set(names).size, names.length);
});

test('Auto-Merge stays inside a lane and runs out', () => {
  const b = new Battle('campaign', 1);
  for (const [lane, col] of [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0]]) { b.nectar = 999; b.readyAt.spitter = 0; b.place('spitter', lane, col); }
  assert.ok(b.usePower(0));
  assert.equal(b.usePower(0), false);
  run(b, 10.5);
  assert.deepEqual(b.units.map((u) => [u.lane, u.level]).sort(), [[0, 3], [1, 1]]);
  assert.equal(b.powerOn('auto-merge'), 0);
  assert.deepEqual(b.drainEvents().filter((e) => e.type === 'power' || e.type === 'power-over').map((e) => e.type), ['power', 'power-over']);
});

test('balance: sensible play usually wins 12 waves; infinite mode always ends', () => {
  const lostAt: number[] = [];
  let plain = 0, wins = 0, guardians = 0, minutes = 0;
  const N = 40;
  for (let s = 0; s < N; s++) {
    const b = new Battle('campaign', s * 7919);
    b.place('spitter', 2, 0);
    b.startWave();
    run(b, 3600, player(b, s % 2 === 0));
    if (b.phase === 'won' && s % 2) plain++;
    assert.ok(b.over);
    if (b.phase === 'won') wins++; else lostAt.push(b.wave);
    guardians += b.guardians.filter((g) => g.state !== 'ready').length;
    minutes += b.time / 60;
  }
  console.log('lost at', lostAt.join(','));
  console.log(`campaign: ${wins}/${N} won (${wins - plain} of 20 merging, ${plain} of 20 not), ${(guardians / N).toFixed(1)} guardians used, ${(minutes / N).toFixed(1)} min`);
  // Merging should win reliably; ignoring it should be a real risk but not hopeless.
  assert.ok(wins - plain >= 18, `merging wins ${wins - plain}`);
  assert.ok(plain <= 10, `wins without merging ${plain}`);
  const waves: number[] = [];
  for (let s = 0; s < 8; s++) {
    const b = new Battle('infinite', s * 104729);
    b.startWave(); run(b, 7200, player(b));
    assert.equal(b.phase, 'lost'); waves.push(b.wave);
  }
  console.log('infinite: reached waves', waves.join(', '));
});

test('a bug on the last tile can hit whatever is biting it', () => {
  for (const id of UNIT_ORDER.filter((i) => UNITS[i].damage && !UNITS[i].lurks)) {
    const b = new Battle('campaign', 3);
    b.nectar = 999;
    for (let l = 0; l < LANES; l++) { b.units.length = l; b.nectar = 999; b.place(id, l, COLS - 1); b.step(60); }
    b.startWave();
    let hits = 0, bites = 0;
    for (let t = 0; t < 25 && !b.over; t += DT) {
      b.step(DT);
      for (const e of b.drainEvents()) { if (e.type === 'hit') hits++; if (e.type === 'enemy-bite') bites++; }
    }
    assert.ok(hits > 0, `${id} never landed a hit (${bites} bites taken)`);
  }
});

test('the lawn turns blue where we hold it and red where the enemy breaks through', () => {
  const b = new Battle('campaign', 5);
  b.nectar = 999;
  b.place('spitter', 0, 0);
  run(b, 8);
  assert.equal(b.ground[0].side, 'blue');
  assert.equal(b.ground[1].side, null, 'an empty lane stays green');
  b.startWave();
  const turned = new Set<string>();
  for (let t = 0; t < 40 && !b.over; t += DT) { b.step(DT); for (const e of b.drainEvents()) if (e.type === 'ground') turned.add(`${e.lane}${e.side}`); }
  assert.ok([...turned].some((t) => t.endsWith('red')), 'an undefended lane under attack turns red');
});

test('Fireflies make Nectar: higher tiers more at a time, lower tiers faster, merging never earns less', () => {
  const tiers = [1, 2, 3].map((n) => formOf('nectar-firefly', n));
  for (let i = 1; i < 3; i++) {
    assert.ok(tiers[i].makes! > tiers[i - 1].makes!);
    assert.ok(tiers[i].every > tiers[i - 1].every);
    assert.ok(tiers[i].makes! / tiers[i].every >= 2 * tiers[i - 1].makes! / tiers[i - 1].every);
  }
  const b = new Battle('campaign', 1);
  b.place('nectar-firefly', 0, 0);
  run(b, 30);
  assert.equal(b.nectar, NECTAR.start - 50, 'nothing before the first wave');
  b.startWave(); b.drainEvents();
  run(b, 20);
  assert.equal(b.drainEvents().filter((e) => e.type === 'nectar-made').length, 3);
});

test('the Queen of Light heals her neighbors only', () => {
  const b = new Battle('campaign', 1);
  b.nectar = 999;
  b.place('nectar-firefly', 1, 1); Object.assign(b.unitAt(1, 1)!, { level: 3 });
  b.place('spitter', 0, 1); b.readyAt.spitter = 0; b.place('spitter', 3, 1);
  b.units.forEach((u) => { u.hp = 100; });
  run(b, 2);
  assert.ok(b.unitAt(0, 1)!.hp > 100);
  assert.equal(b.unitAt(3, 1)!.hp, 100);
});

test('the team can be swapped mid-battle, and the newcomer recharges first', () => {
  const b = new Battle('campaign', 1);
  assert.equal(b.team.length, TEAM_SIZE);
  assert.ok(b.swap(0, 'blade-mantis'));
  assert.equal(b.rechargeLeft('blade-mantis'), 0, 'free before the battle starts');
  b.startWave();
  assert.ok(b.swap(1, 'leaf-archer'));
  assert.equal(b.team[1], 'leaf-archer');
  b.nectar = 999;
  assert.equal(b.place('leaf-archer', 0, 0), 'recharging');
  assert.ok(b.swap(0, 'leaf-archer'), 'a bug already in the team trades places');
  assert.deepEqual(b.team.slice(0, 2), ['leaf-archer', 'blade-mantis']);
  assert.equal(new Set(b.team).size, TEAM_SIZE);
});

test('waves shove enemies back, and the medic heals her neighbors without attacking', () => {
  const b = new Battle('campaign', 3);
  b.nectar = 999;
  b.place('ladybug-medic', 0, 1); b.place('spitter', 0, 0); b.unitAt(0, 0)!.hp = 100;
  for (let l = 0; l < LANES; l++) { b.readyAt['tide-strider'] = 0; b.nectar = 999; b.place('tide-strider', l, 2); }
  b.startWave();
  let back = false, mends = 0, last = new Map<number, number>();
  for (let t = 0; t < 25; t += DT) {
    b.step(DT);
    for (const e of b.enemies) { if (e.x > (last.get(e.key) ?? 99) + 0.05) back = true; last.set(e.key, e.x); }
    mends += b.drainEvents().filter((e) => e.type === 'mend').length;
  }
  assert.ok(back); assert.ok(mends > 0); assert.ok(b.unitAt(0, 0)!.hp > 100);
});

test('a damaged or old save still gives a full team', () => {
  for (const raw of [null, 5, {}, { team: ['spitter', 'spitter', 'gone', 7] }, { team: 'x' }]) {
    const { team } = clean(raw);
    assert.equal(new Set(team).size, TEAM_SIZE);
  }
  assert.equal(clean({ team: ['blade-mantis'] }).team[0], 'blade-mantis');
});

test('the dung ball rolls over several enemies, hurting each once, then breaks', () => {
  const b = new Battle('campaign', 1, ['boulder-dung']);
  b.phase = 'wave'; b.spawns = [{ at: 1e9, id: 'stag-beetle', lane: 0 }] as never;
  b.nectar = 999;
  b.place('boulder-dung', 2, 0);
  for (const x of [5, 5.8, 6.6, 7.4]) b.enemies.push({ key: 900 + x * 10, id: 'stag-beetle', lane: 2, x, hp: 900, maxHp: 900, cooldown: 9, slowUntil: 0, slowFactor: 1, poisonUntil: 0, poisonRate: 0, bornAt: 0, attackAt: -9, hitAt: -9, biting: false, biteAt: null } as never);
  let hits = 0, broke = 0;
  for (let i = 0; i < 60 * 9 && !broke; i++) {
    b.step(1 / 60);
    for (const e of b.drainEvents()) { if (e.type === 'hit') hits++; if (e.type === 'shatter') broke++; }
  }
  assert.equal(broke, 1);
  assert.equal(b.enemies.filter((e) => e.hp < 900).length, 3);
  assert.ok(hits >= 3);
});

test('the first lessons open one, three and five lanes, and are won with a few simple bugs', () => {
  assert.deepEqual(LESSONS.map((l) => l.open), [1, 3, 5]);
  for (const lesson of LESSONS) {
    const b = new Battle('lesson', 5, undefined, lesson);
    const lanes = [0, 1, 2, 3, 4].filter((l) => b.isOpen(l));
    assert.equal(lanes.length, lesson.open);
    if (lesson.open < 5) assert.equal(b.place('spitter', 0, 0), 'closed');
    for (let t = 0; t < 240 && !b.over; t += DT) {
      // One shooter per lane as Nectar allows, then a shield in front.
      for (const [id, col] of [['spitter', 1], ['rhino-beetle', 4]] as const) { const l = lanes.find((x) => !b.unitAt(x, col)); if (l !== undefined && b.canAfford(id)) b.place(id, l, col); }
      if (b.phase === 'prep' && t > 6) b.startWave();
      b.step(DT);
      assert.ok(b.enemies.every((e) => b.isOpen(e.lane)));
    }
    assert.equal(b.phase, 'won', lesson.title);
  }
});

test('names keep letters of any alphabet and drop the rest', () => {
  assert.equal(cleanName('  <b>José 王!</b>'), 'bJosé 王b');
  assert.equal(cleanName('x'.repeat(40)).length, 14);
  assert.deepEqual([clean({ name: 7, lessons: 99 }).name, clean({ lessons: 99 }).lessons], ['', 3]);
});

const crowd = (b: Battle, at: [number, number][], hp = 900) => {
  b.phase = 'wave'; b.wave = 1; b.spawns = [{ at: 1e9, id: 'fly', lane: 0 }];
  at.forEach(([lane, x], i) => b.enemies.push({ key: 900 + i, id: 'stag-beetle', lane, x, hp, maxHp: hp, cooldown: 0, slowUntil: 0, slowFactor: 1, poisonUntil: 0, poisonRate: 0, bornAt: 0, attackAt: -9, hitAt: -9, biting: false, biteAt: null }));
};
const carrying = (...p: Power[]) => new Battle('campaign', 1, undefined, undefined, p);

test('two power-ups of the same kind and tier merge into the next tier, up to three', () => {
  const b = carrying({ id: 'mutiny', tier: 1 }, { id: 'mutiny', tier: 1 }, { id: 'mutiny', tier: 2 }, { id: 'earthquake', tier: 3 }, { id: 'earthquake', tier: 3 });
  assert.equal(b.mergePowers(0, 2), false);
  assert.ok(b.mergePowers(0, 1)); assert.ok(b.mergePowers(1, 2));
  assert.equal(b.mergePowers(3, 4), false);
  assert.deepEqual(b.powers, [null, null, { id: 'mutiny', tier: 3 }, { id: 'earthquake', tier: 3 }, { id: 'earthquake', tier: 3 }]);
  assert.equal(b.usePower(2), false, 'nothing to turn, so it is kept');
});

test('an earthquake hurts and stuns everyone; a mutiny makes enemies fight each other', () => {
  const b = carrying({ id: 'earthquake', tier: 2 }, { id: 'mutiny', tier: 3 });
  crowd(b, [[0, 5], [0, 7], [4, 8]]);
  assert.ok(b.usePower(0));
  run(b, 2.8);
  assert.deepEqual(b.enemies.map((e) => [e.hp, e.x]), [[600, 5], [600, 7], [600, 8]]);
  run(b, 0.3);
  assert.ok(b.usePower(1));
  run(b, 9);
  assert.ok(b.enemies.filter((e) => e.lane === 0).every((e) => e.hp < 600) || b.enemies.filter((e) => e.lane === 0).length < 2);
  assert.equal(b.units.length, 0);
  run(b, 4);
  assert.ok(b.enemies.some((e) => e.lane === 4 && e.x < 8), 'they march again afterwards');
});

test('All Directions reaches other lanes, and Nectar Rush multiplies what comes in', () => {
  const b = carrying({ id: 'all-directions', tier: 2 }, { id: 'nectar-rush', tier: 3 });
  b.nectar = 999; b.place('spitter', 2, 3);
  crowd(b, [[0, 6.6], [3, 5.6], [2, 7]]);
  run(b, 2); assert.equal(b.enemies.filter((e) => e.hp < 900).length, 1);
  b.usePower(0); run(b, 6);
  assert.ok(b.enemies.filter((e) => e.hp < 900).length >= 2);
  const c = carrying({ id: 'nectar-rush', tier: 3 });
  crowd(c, [[0, 9]], 9e5); c.usePower(0); const had = c.nectar; run(c, NECTAR.tickEvery + 0.1);
  assert.equal(c.nectar - had, NECTAR.perTick * 4);
});

test('bought power-ups outlast a battle, and broken shop saves are repaired', () => {
  const b = carrying({ id: 'mutiny', tier: 1, bought: true }, { id: 'mutiny', tier: 1 }, { id: 'earthquake', tier: 1 });
  b.mergePowers(1, 0);
  assert.deepEqual(b.powers[0], { id: 'mutiny', tier: 2, bought: true });
  for (let i = 0; i < 9 && b.hasRoomFor({ id: 'nectar-rush', tier: 3 }); i++) b.givePower({ id: 'nectar-rush', tier: 3 });
  assert.equal(b.powers.filter(Boolean).length, 5);
  const s = clean({ coins: -5, powers: [{ id: 'gone', tier: 1 }, { id: 'mutiny', tier: 9 }, { id: 'mutiny', tier: 2 }], skins: ['rhino-knight', 'x'], wearing: { 'rhino-beetle': 'rhino-knight', spitter: 'rhino-knight', 'ant-swarm': 'ant-legion' } });
  assert.deepEqual([s.coins, s.powers, s.skins, s.wearing], [100, [{ id: 'mutiny', tier: 2, bought: true }], ['rhino-knight'], { 'rhino-beetle': 'rhino-knight' }]);
});

test('bugs can be moved, and swapped with another bug', () => {
  const b = new Battle('campaign', 1);
  b.nectar = 999;
  b.place('spitter', 0, 0); b.place('web-weaver', 1, 1);
  const [a, c] = b.units;
  assert.equal(b.move(a.key, 2, 4), 'ok');
  assert.deepEqual([a.lane, a.col, a.x], [2, 4, 4.5]);
  assert.equal(b.move(a.key, 1, 1), 'ok');
  assert.deepEqual([a.lane, a.col, c.lane, c.col], [1, 1, 2, 4]);
  assert.equal(b.move(a.key, 5, 0), 'closed');
  b.startWave();
  assert.equal(b.move(a.key, 0, 0), 'resting');
  run(b, 3.2);
  assert.equal(b.move(a.key, 0, 0), 'ok');
  assert.equal(b.move(a.key, 0, 1), 'resting');
});

test('a boss leads every sixth wave and calls others; no Guardian tramples it', () => {
  const b = new Battle('campaign', 5);
  b.wave = 5; b.startWave();
  assert.equal(b.spawns.filter((s) => s.id === 'boss-hornet-queen').length, 1);
  b.spawns = [{ id: 'boss-hornet-queen', lane: 2, at: 0 }];
  const seen = new Set<string>();
  let hurt = 0;
  for (let t = 0; t < 120 && !b.over; t += DT) {
    b.step(DT);
    for (const e of b.drainEvents()) seen.add(e.type);
    const q = b.enemies.find((e) => e.id === 'boss-hornet-queen');
    if (q && seen.has('boss-call') && !seen.has('guardian')) q.x = Math.min(q.x, 0.2);
    if (b.guardians[2].state === 'spent' && q) { hurt = q.hp / q.maxHp; break; }
  }
  assert.ok(seen.has('boss') && seen.has('boss-call') && seen.has('guardian'));
  assert.ok(hurt > 0.3 && hurt < 0.7, `${hurt}`);
});

test('every Guardian does its own thing', () => {
  for (const id of GUARDIAN_IDS) {
    const b = new Battle('campaign', 2, undefined, undefined, [], ['moss', 'frost', id, 'gold', 'magma'].map((x, i) => (x === id && i !== 2 ? 'dune' : x)) as GuardianId[]);
    b.nectar = 500; b.place('rhino-beetle', 1, 8); b.units[0].hp = 100;
    b.wave = 1; b.phase = 'wave';
    b.spawns = [{ id: 'fly', lane: 2, at: 0 }, { id: 'armored-rhino', lane: 3, at: 0 }];
    b.step(DT); b.enemies[0].x = 0; b.enemies[1].x = 5;
    const nectar = b.nectar, rhino = b.enemies[1], hp = rhino.hp;
    run(b, 1);
    const did = b.nectar > nectar + 100 || rhino.hp < hp || rhino.x > 5 || (rhino.stunUntil ?? 0) > 0 || rhino.slowUntil > 0 || b.units[0].hp > 500 || GUARDIANS[id].again;
    assert.ok(did, id);
    run(b, 1.5);
    assert.equal(b.guardians[2].state, id === 'diamond' ? 'ready' : 'spent', id);
  }
});

test('zombie mode: the beaten rise once, our fallen turn on us, and fire keeps them down', () => {
  const night = (seed: number) => { const b = new Battle('zombie', seed); b.wave = 9; b.phase = 'wave'; return b; };
  let rose = 0, burnt = 0;
  for (let s = 0; s < 40; s++) for (const fire of [false, true]) {
    const b = night(s);
    b.spawns = [{ id: 'fly', lane: 0, at: 0 }, { id: 'fly', lane: 4, at: 1e9 }];
    b.step(DT); b.enemies[0].x = 5; b.enemies[0].hp = 0; b.enemies[0].burnt = fire;
    b.step(DT);
    if (!b.graves.length) continue;
    if (fire) { burnt++; continue; }
    rose++;
    run(b, 2.6);
    assert.ok(b.enemies[0].risen && b.enemies[0].x === 5, 'climbing out');
    b.enemies[0].hp = 0; b.step(DT);
    assert.equal(b.graves.length + b.enemies.length, 0, 'only once');
  }
  assert.ok(rose > 18 && rose < 36, `${rose}`);
  assert.equal(burnt, 0);
  const b = night(1);
  b.place('spitter', 2, 3); b.units[0].hp = 0;
  run(b, 3.6);
  assert.deepEqual(b.enemies.map((e) => e.was), [{ id: 'spitter', level: 1 }]);
  assert.ok(b.enemies[0].x < 3.5 && b.phase === 'wave');
  const day = new Battle('campaign', 1); day.wave = 9; day.phase = 'wave'; day.place('spitter', 2, 3); day.units[0].hp = 0; day.step(DT);
  assert.equal(day.graves.length, 0);
});

test('balance: a night can be survived, but not by everyone', () => {
  let merging = 0, plain = 0, minutes = 0;
  const waves: number[] = [];
  for (let s = 0; s < 40; s++) {
    const b = new Battle('zombie', s * 7919);
    b.place('spitter', 2, 0); b.startWave();
    run(b, 3600, player(b, s % 2 === 0));
    assert.ok(b.over);
    minutes += b.time / 60;
    if (b.phase === 'won') { if (s % 2) plain++; else merging++; } else waves.push(b.wave);
  }
  console.log(`zombie: merging ${merging}/20, not ${plain}/20, ${(minutes / 40).toFixed(1)} min, lost at ${waves.join()}`);
  assert.ok(merging >= 14 && plain <= 14);
});

test('waves bring slow Alphas and quick runts, more of them as they go on', () => {
  const kinds = (wave: number) => { const b = new Battle('infinite', 9); b.wave = wave - 1; b.startWave(); return b.spawns.filter((s) => s.build).map((s) => s.build!); };
  assert.deepEqual(kinds(2), []);
  assert.ok(kinds(4).includes('alpha') && kinds(4).includes('runt'));
  assert.ok(kinds(12).filter((k) => k === 'alpha').length > kinds(4).filter((k) => k === 'alpha').length);
  const b = new Battle('campaign', 3);
  const def = (build?: 'alpha' | 'runt') => b.defOf({ id: 'stag-beetle', build });
  assert.ok(def('alpha').speed < def().speed && def('runt').speed > def().speed && def('alpha').bite > def().bite);
});

const field = (list: [EnemyId, number, number][]) => {
  const b = new Battle('campaign', 6);
  b.nectar = 900;
  b.place('spitter', 0, 0); b.step(20); b.place('rhino-beetle', 3, 2);
  b.startWave(); b.spawns = [{ at: 1e9, id: 'fly', lane: 0 }];
  for (const [id, lane, x] of list) { b.spawns.unshift({ at: 0, id, lane }); b.step(DT); b.enemies[b.enemies.length - 1].x = x; }
  return b;
};
test('a gale blows enemies back: one lane, then all, then further; bosses go half as far', () => {
  for (const [tier, away, other] of [[1, 2, 0], [2, 2, 2], [3, 4, 4]] as const) {
    const b = field([['armored-rhino', 1, 3], ['armored-rhino', 2, 4], ['boss-tyrant', 4, 4]]);
    b.powers = [{ id: 'shockwave', tier }, null, null, null, null];
    assert.ok(b.usePower(0));
    run(b, 0.7);
    const at = (lane: number) => b.enemies.find((e) => e.lane === lane)!.x;
    assert.ok(Math.abs(at(1) - 3 - away) < 0.3, `tier ${tier}: ${at(1)}`);
    assert.ok(Math.abs(at(2) - 4 - other) < 0.3);
    assert.ok(Math.abs(at(4) - 4 - other / 2) < 0.3);
  }
});
test('a nuke clears both sides once, pays half back, hurts bosses and spares Guardians', () => {
  const b = field([['armored-rhino', 1, 5], ['boss-tyrant', 2, 6]]);
  b.powers = [{ id: 'nuke', tier: 1 }, { id: 'nuke', tier: 1 }, null, null, null];
  assert.equal(b.mergePowers(0, 1), false, 'nukes do not merge');
  assert.ok(b.usePower(0));
  assert.equal(b.units.length, 2, 'it has to fall first');
  const before = b.nectar;
  run(b, 1.35);
  assert.equal(b.units.length, 0);
  assert.deepEqual(b.enemies.map((e) => e.id), ['boss-tyrant']);
  assert.ok(b.enemies[0].hp <= b.enemies[0].maxHp / 2 && b.enemies[0].hp > 0);
  assert.ok(b.nectar >= before + 60, `${before} to ${b.nectar}`);
  assert.ok(b.guardians.every((g) => g.state === 'ready'));
  assert.equal(b.usePower(1), false, 'only one a battle');
});

test('the wizard destroys every enemy, bosses too, spares our bugs, and comes once', () => {
  const b = field([['armored-rhino', 1, 5], ['boss-tyrant', 2, 6]]);
  b.powers = [{ id: 'wizard', tier: 1 }, { id: 'wizard', tier: 1 }, null, null, null];
  assert.equal(b.mergePowers(0, 1), false);
  const mine = b.units.length;
  assert.ok(b.usePower(0));
  run(b, 2);
  assert.equal(b.enemies.length, 2, 'he has to fly in first');
  run(b, 0.3);
  assert.equal(b.enemies.length, 0);
  assert.equal(b.units.length, mine);
  assert.equal(b.usePower(1), false);
  let won = 0;
  for (let i = 0; i < 2000; i++) { const c = new Battle('campaign', i); c.wave = 6; c.maybeWizard(); if (c.powers.some((p) => p?.id === 'wizard')) won++; }
  assert.ok(won > 80 && won < 260, `won ${won} of 2000`);
});

test('two different power-ups of one tier merge into one that does both', () => {
  const b = new Battle('campaign', 3);
  b.powers = [{ id: 'earthquake', tier: 2 }, { id: 'mutiny', tier: 2, bought: true }, { id: 'nectar-rush', tier: 1 }, { id: 'nuke', tier: 1 }, { id: 'mutiny', tier: 2 }];
  assert.equal(b.mergePowers(0, 2), false, 'not across tiers');
  assert.equal(b.mergePowers(3, 2), false, 'the nuke stays alone');
  assert.ok(b.mergePowers(0, 1));
  assert.deepEqual(b.powers[1], { id: 'mutiny', tier: 2, with: 'earthquake', bought: true });
  assert.equal(b.mergePowers(4, 1), false, 'no third kind');
  b.powers[0] = { id: 'earthquake', tier: 2, with: 'mutiny' };
  assert.equal(b.usePower(1), false, 'waits for enemies');
  assert.ok(b.mergePowers(0, 1));
  assert.equal(b.powers[1]!.tier, 3);
  b.startWave(); for (let i = 0; i < 400; i++) b.step(1 / 60);
  assert.ok(b.usePower(1));
  assert.ok(b.powerOn('mutiny') === 3 && b.enemies.every((e) => e.stunUntil! > b.time || e.hp <= 0));
  assert.deepEqual(clean({ powers: [{ id: 'mutiny', tier: 2, with: 'nuke' }, { id: 'mutiny', tier: 2, with: 'earthquake' }] }).powers.map((p) => p.with), [undefined, 'earthquake']);
});

test('weapons and armor change what a bug can do, on the lawn too', () => {
  assert.equal(fitted('rhino-beetle', 1, { armor: 'shell-5' }).hp, formOf('rhino-beetle', 1).hp * 2);
  const b = new Battle('campaign', 6, undefined, undefined, undefined, undefined, { 'rhino-beetle': { armor: 'shield-1' } });
  b.nectar = 900;
  b.place('rhino-beetle', 1, 3); b.place('spitter', 1, 1);
  const [rhino, spitter] = b.units;
  b.startWave(); b.spawns = [{ at: 0, id: 'armored-rhino', lane: 1 }, { at: 1e9, id: 'fly', lane: 0 }];
  b.step(DT); b.enemies[0].x = rhino.x + 0.4; b.enemies[0].hp = b.enemies[0].maxHp = 1e6;
  const seen: string[] = [];
  while (rhino.hp === rhino.maxHp && b.time < 60) { b.step(DT); seen.push(...b.drainEvents().map((e) => e.type)); }
  assert.equal(seen.filter((t) => t === 'blocked').length, 2, 'two bites stopped, the third gets through');
  const before = spitter.maxHp;
  spitter.hp = before / 2;
  b.wear({ spitter: { armor: 'shell-2' } });
  assert.ok(Math.abs(spitter.hp / spitter.maxHp - 0.5) < 0.01 && spitter.maxHp > before);
});
test('worn weapons fight by themselves, also on a bug with no attack of its own', () => {
  const field = (weapon: Gear, foes: [number, number][], bug: UnitId = 'nectar-firefly') => {
    const b = new Battle('campaign', 6, undefined, undefined, undefined, undefined, { [bug]: { weapon } });
    b.nectar = 900; b.place(bug, 2, 1);
    b.startWave(); b.spawns = [...foes.map(([lane]) => ({ at: 0, id: 'stag-beetle' as const, lane })), { at: 1e9, id: 'fly' as const, lane: 0 }];
    b.step(DT);
    b.enemies.forEach((e, i) => { e.x = foes[i][1]; e.hp = e.maxHp = 1e6; e.stunUntil = 1e9; });
    const seen: string[] = [];
    while (b.time < 6) { b.step(DT); seen.push(...b.drainEvents().map((e) => e.type)); }
    return { lost: b.enemies.map((e) => e.maxHp - e.hp), fired: seen.filter((t) => t === 'arm').length };
  };
  const ball = field('cannon-3', [[2, 6], [2, 6.5], [1, 6]]);
  assert.ok(ball.fired >= 2 && ball.lost[0] > 0 && Math.abs(ball.lost[1] / ball.lost[0] - 0.5) < 0.01 && ball.lost[2] === 0, JSON.stringify(ball));
  const spear = field('lance-3', [[2, 4], [2, 5.5], [2, 7], [2, 8.5]]);
  assert.ok(spear.lost[0] > 0 && spear.lost[2] > 0 && spear.lost[3] < spear.lost[0], JSON.stringify(spear));
  const blade = field('dagger-3', [[2, 5], [2, 8.5]]);
  assert.ok(blade.lost[0] > 0 && blade.lost[1] === 0 && blade.fired >= 5, JSON.stringify(blade));
  const sweep = field('scythe-3', [[2, 2.5], [1, 2.5], [2, 6]]);
  assert.ok(sweep.lost[0] > 0 && Math.abs(sweep.lost[1] / sweep.lost[0] - 0.5) < 0.01 && sweep.lost[2] === 0, JSON.stringify(sweep));
});
test('a Guardian on its post uses its weapons, and extra weapons strike half as often', () => {
  const b = new Battle('campaign', 6, undefined, undefined, undefined, undefined, { gold: { weapon: 'cannon-5' } });
  b.startWave(); b.spawns = [{ at: 0, id: 'armored-rhino', lane: 0 }, { at: 1e9, id: 'fly', lane: 1 }];
  while (b.time < 8) b.step(DT);
  assert.ok(b.enemies[0].hp < b.enemies[0].maxHp && b.guardians[0].state === 'ready');
  const two = armsOf({ weapon: 'cannon-1', weapon3: 'cannon-1' });
  assert.equal(two[1].every, two[0].every * 2);
});
test('gear is owned once, moves between bugs and merges in every layout', () => {
  let out = equip({}, { 'lance-1': 1 }, 'spitter', 'lance-1');
  out = equip(out, { 'lance-1': 1 }, 'ant-swarm', 'lance-1');
  assert.equal(out.spitter?.weapon, undefined);
  assert.equal(out['ant-swarm']?.weapon, 'lance-1');
  const owned = mergeGear({ 'lance-1': 2 }, 'lance-1')!;
  assert.deepEqual(owned, { 'lance-1': 0, 'lance-2': 1 });
  assert.equal(refit({ spitter: { weapon: 'lance-1' }, 'ant-swarm': { weapon: 'lance-1' } }, owned, 'lance-1').spitter?.weapon, 'lance-2');
  assert.equal(mergeGear({ 'lance-5': 2 }, 'lance-5'), null);
});
test('an old save keeps its team as the first layout', () => {
  const s = clean({ team: ['thorn-cannon', 'spitter'], coins: 5 });
  assert.equal(s.layouts.length, 1);
  assert.equal(s.layouts[0].name, 'Layout 1');
  assert.equal(s.team[0], 'thorn-cannon');
  const t = clean({ gear: { 'helmet-2': 1, junk: 4 }, layout: 1, layouts: [{ name: 'A' }, { name: 'Rain!!', team: ['tide-strider'], outfit: { spitter: { armor: 'helmet-2' }, 'ant-swarm': { armor: 'helmet-2' } } }] });
  assert.deepEqual(t.gear, { 'helmet-2': 1 });
  assert.equal(t.layouts[1].name, 'Rain');
  assert.equal(t.team[0], 'tide-strider');
  assert.deepEqual(t.outfit, { spitter: { armor: 'helmet-2' } });
});

test('several weapons and armor: the extra ones count for half, and none is worn twice', () => {
  const all = fitted('spitter', 1, { weapon: 'scythe-5', armor: 'shell-5' }), base = formOf('spitter', 1);
  assert.equal(all.hp, base.hp * 2);
  assert.ok(Math.abs(fitted('spitter', 1, { armor: 'shell-5', armor2: 'shell-5' }).hp - base.hp * 3) <= 1, 'a second shell adds half');
  let out = equip({}, { 'lance-1': 1, 'shell-1': 1 }, 'spitter', 'lance-1', 'weapon3');
  assert.deepEqual(out, { spitter: { weapon3: 'lance-1' } });
  out = equip(out, { 'lance-1': 1 }, 'spitter', 'lance-1', 'weapon');
  assert.deepEqual(out, { spitter: { weapon: 'lance-1' } });
  assert.equal(equip(out, { 'lance-1': 1, 'shell-1': 1 }, 'spitter', 'shell-1', 'weapon2'), out);
  assert.deepEqual(better({ weapon: 'lance-1', weapon2: 'dagger-3' }, { weapon: 'scythe-2', weapon2: 'cannon-1', armor: 'shell-1' }), { weapon: 'dagger-3', weapon2: 'scythe-2', weapon3: 'lance-1', weapon4: 'cannon-1', armor: 'shell-1' });
});
test('dragging between slots trades places, and new things go to an empty slot first', () => {
  const on: Outfit = { spitter: { weapon: 'lance-1', weapon4: 'dagger-3', armor: 'shell-1' } };
  assert.deepEqual(moveGear(on, 'spitter', 'weapon', 'weapon4').spitter, { weapon: 'dagger-3', weapon4: 'lance-1', armor: 'shell-1' });
  assert.deepEqual(moveGear(on, 'spitter', 'armor', 'armor2').spitter, { weapon: 'lance-1', weapon4: 'dagger-3', armor2: 'shell-1' });
  assert.equal(moveGear(on, 'spitter', 'weapon', 'armor'), on);
  assert.equal(roomFor(on.spitter, 'scythe-1'), 'weapon2');
  assert.equal(roomFor(on.spitter, 'helmet-1'), 'armor2');
  assert.equal(roomFor(undefined, 'helmet-1'), 'armor');
});
test('an Apex Guardian charges harder with gear on, and keeps it in a save', () => {
  const charge = (outfit: Outfit) => {
    const b = new Battle('campaign', 6, undefined, undefined, undefined, ['steel', 'frost', 'moss', 'violet', 'magma'], outfit);
    b.nectar = 9000; b.place('rhino-beetle', 1, 5);
    b.startWave(); b.spawns = [{ at: 0, id: 'armored-rhino', lane: 0 }, { at: 0, id: 'armored-rhino', lane: 1 }, { at: 1e9, id: 'fly', lane: 4 }];
    b.step(DT);
    const [runner, beside] = b.enemies;
    beside.x = 3; runner.x = 0.01;
    for (let i = 0; i < 40 && b.guardians[0].state === 'ready'; i++) b.step(DT);
    assert.notEqual(b.guardians[0].state, 'ready');
    return { lost: beside.maxHp - beside.hp, x: beside.x, stun: (beside.stunUntil ?? 0) - b.time, blocked: b.units[0].blocked ?? 0 };
  };
  const bare = charge({}), armed = charge({ steel: { weapon: 'cannon-5', weapon2: 'lance-5', armor: 'helmet-5', armor2: 'shield-5' } });
  assert.ok(armed.lost >= bare.lost + 255 && armed.x > bare.x + 0.8 && armed.stun > 3 && armed.blocked === -5, JSON.stringify(armed));
  assert.deepEqual(clean({ gear: { 'lance-2': 1 }, layouts: [{ name: 'A', outfit: { gold: { weapon4: 'lance-2' } } }] }).outfit, { gold: { weapon4: 'lance-2' } });
  assert.deepEqual(chargeOf(), { damage: 0, poison: 0, push: 0, boss: 0, stun: 0, mends: 0, blocks: 0 });
});
