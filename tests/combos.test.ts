import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COMBOS } from '../src/game/combos';
import { BUGS, type EnemyId, type UnitId, UNITS } from '../src/game/data';
import { Battle, type GameEvent } from '../src/game/engine';
import { type Weather, WEATHERS } from '../src/game/types';

const DT = 1 / 30;
function field(weather: Weather, bug: UnitId, foes: number[], id: EnemyId = 'armored-rhino') {
  const b = new Battle('campaign', 4), seen: GameEvent[] = [];
  b.weather = weather; b.nectar = 999; b.place(bug, 2, 1); b.startWave();
  b.spawns = [...foes.map(() => ({ at: 0, id, lane: 2 })), { at: 1e9, id: 'fly' as EnemyId, lane: 0 }];
  b.step(DT); b.enemies.forEach((e, i) => { e.x = foes[i]; });
  const go = (s: number) => { for (let t = 0; t < s; t += DT) { b.step(DT); seen.push(...b.drainEvents()); } };
  return { b, go, of: (c: string) => seen.filter((e) => e.type === 'combo' && e.combo === c) };
}
test('every combo names a real weather and bug', () => {
  for (const c of COMBOS) { assert.ok(WEATHERS.includes(c.weather)); for (const b of c.bugs) assert.ok(b in BUGS); }
});
test('in rain a Firefly strikes three enemies, and webs slow more', () => {
  const f = field('rain', 'nectar-firefly', [5, 6, 7, 8]); f.go(6);
  const hit = f.of('live-wire')[0]; assert.ok(hit?.type === 'combo' && hit.hits!.length === 3);
  assert.equal(f.b.enemies.filter((e) => e.hp < e.maxHp).length, 3);
  const slow = (w: Weather) => { const x = field(w, 'web-weaver', [5]); x.go(3); return x.b.enemies[0].slowFactor; };
  assert.ok(Math.abs(slow('rain') - slow('clear') * 0.7) < 1e-9);
});
test('clear skies pay Fireflies between waves and quicken the Spitter', () => {
  const b = new Battle('campaign', 4); b.nectar = 999; b.place('nectar-firefly', 0, 0); b.startWave(); b.spawns = [];
  (b as unknown as { forecast: Weather[] }).forecast = ['clear'];
  const n = b.nectar; b.step(DT);
  assert.equal(b.weather, 'clear'); assert.equal(b.nectar, n + 15);
  const s = field('clear', 'spitter', [7]); s.go(8);
  assert.ok(s.b.units[0].cooldown <= UNITS.spitter.every / 1.2);
});
test('in fog a Blade Centipede ambushes once a wave, and fallen Ants leave a pool', () => {
  const c = field('fog', 'blade-centipede', [2.6]);
  assert.ok(c.b.units[0].hidden); c.go(3);
  assert.equal(c.of('ambush').length, 1); assert.ok(!c.b.units[0].hidden);
  const a = field('fog', 'ant-swarm', [2]); a.b.units[0].hp = 0; a.go(0.1);
  assert.equal(a.b.pools.length, 1);
  const hp = a.b.enemies[0].hp; a.go(1); assert.ok(a.b.enemies[0].hp < hp - 20);
  a.go(8); assert.equal(a.b.pools.length, 0);
});
