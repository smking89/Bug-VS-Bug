// Broken or tampered saves, and rules that once went wrong.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { endClash, evolveFighters, sendFighter, takeClashPower, wakeRival } from '../src/game/cheats';
import { CLASH, Clash } from '../src/game/clash';
import { type BugId, BUGS, NUKE, POWERS, running } from '../src/game/data';
import { Battle, type Enemy } from '../src/game/engine';
import { tuned } from '../src/game/tuned';
import { clean, cleanName } from '../src/save';

const battle = () => { const b = new Battle('campaign', 7, ['spitter', 'rhino-beetle']); b.nectar = 999; b.place('rhino-beetle', 2, 3); b.startWave(); while (!b.enemies.length) b.step(1 / 30); b.powers = [null, null, null, null, null]; return b; };

test('names that belong to JavaScript itself are not items', () => {
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    const s = clean({ team: [name], skins: [name], coats: [name], coat: name, boards: [name], board: name, effects: [name], powers: [{ id: name, tier: 1 }, { id: 'earthquake', tier: 1, with: name }], layouts: [{ name: 'A', team: [name], guard: [name], outfit: { [name]: { weapon: name } } }], gear: { [name]: 3 }, wearing: { [name]: name } });
    assert.deepEqual([s.skins, s.coats, s.coat, s.boards, s.board, s.effects, s.gear, s.outfit], [[], [], null, [], null, [], {}, {}]);
    assert.ok(!(s.team as string[]).includes(name) && Number.isFinite(s.coins));
    assert.deepEqual(s.powers.map((p) => [p.id, p.with]), [['earthquake', undefined]]);
  }
  assert.equal(clean({ powers: [{ id: 'earthquake', tier: 1, with: 'wizard' }] }).powers[0].with, undefined);
});
test('any junk makes a save that works', () => {
  for (const junk of [null, 5, 'x', [], { team: 5, layouts: 'x', gear: [], settings: 3, campaign: {}, powers: [null, 3], coins: 'many', name: {} }, { layouts: [null, 4, {}] }, { coins: Infinity }, { coins: NaN }]) {
    const s = clean(junk);
    assert.equal(s.team.length, 6); assert.ok(Number.isFinite(s.coins) && s.layouts.length >= 1);
    assert.deepEqual(clean(JSON.parse(JSON.stringify(s))), s);
  }
});
test('a long name is never cut through the middle of a letter', () => {
  const name = cleanName('𝐀'.repeat(20), 13);
  assert.equal(name, '𝐀'.repeat(6));
  assert.equal(cleanName('  Bug   King!<b>'), 'Bug Kingb');
});
test('the same items in other slots fight differently under every sky', () => {
  const id = (Object.keys(BUGS) as BugId[]).find((b) => BUGS[b].when?.some((w) => w.weather) && BUGS[b].damage > 0)!;
  const sky = { weather: BUGS[id].when!.find((w) => w.weather)!.weather![0], night: false };
  const a = tuned(id, 1, { weapon: 'cannon-5', weapon2: 'dagger-1' } as never, sky), b = tuned(id, 1, { weapon2: 'dagger-1', weapon: 'cannon-5' } as never, sky);
  const c = tuned(id, 1, { weapon2: 'cannon-5', weapon: 'dagger-1' } as never, sky), d = tuned(id, 1, { weapon: 'dagger-1', weapon2: 'cannon-5' } as never, sky);
  assert.deepEqual(a, b); assert.deepEqual(c, d); assert.notDeepEqual(a, c);
});
test('a weaker power-up adds time to a stronger one instead of replacing it', () => {
  assert.deepEqual(running({ tier: 3, until: 20 }, { tier: 1 }, 10, 9), { tier: 3, until: 23 });
  assert.deepEqual(running({ tier: 1, until: 20 }, { tier: 3 }, 10, 15), { tier: 3, until: 25 });
  assert.deepEqual(running({ tier: 3, until: 9 }, { tier: 1 }, 10, 8), { tier: 1, until: 18 });
  const b = battle(); b.powers[0] = { id: 'nectar-rush', tier: 3 }; b.powers[1] = { id: 'nectar-rush', tier: 1 };
  b.usePower(0); b.usePower(1);
  assert.equal(b.powerOn('nectar-rush'), 3); assert.ok(b.active['nectar-rush']!.until > b.time + POWERS['nectar-rush'].seconds[2]);
});
test('an earthquake never shortens a longer stop, and only ice looks like ice', () => {
  const b = battle(), e = b.enemies[0] as Enemy; e.hp = e.maxHp = 1e6; e.stunUntil = b.time + 60; e.frozen = true;
  b.powers[0] = { id: 'earthquake', tier: 1 }; b.usePower(0);
  assert.equal(e.stunUntil, b.time + 60); assert.equal(e.frozen, true);
  e.stunUntil = 0; b.powers[0] = { id: 'earthquake', tier: 1 }; b.usePower(0);
  assert.ok(e.stunUntil > b.time); assert.equal(e.frozen, false);
});
test('the nuke takes soldiers and poison too', () => {
  const b = battle();
  b.troops.push({ key: 900, from: 1, id: 'storm-termite-queen', level: 1, lane: 1, x: 3, hp: 1e6, maxHp: 1e6, damage: 0, bornAt: 0, attackAt: -9, strikeAt: null, hitAt: -9, marching: false });
  b.pools.push({ key: 901, lane: 1, x: 5, until: 1e6, rate: 1 });
  b.powers[0] = { id: 'nuke', tier: 1 }; b.usePower(0);
  for (let t = 0; t < NUKE.falls + 0.1; t += 1 / 30) b.step(1 / 30);
  assert.deepEqual([b.units.length, b.troops.length, b.pools.length], [0, 0, 0]);
});
test('test tools work on a team deathmatch', () => {
  const c = new Clash({ blue: ['spitter'], red: ['spitter'] }, 5);
  wakeRival(c, false); c.testRich = true; sendFighter(c, 'blue', 'tempest-archon' as BugId); sendFighter(c, 'red', 'rhino-beetle'); evolveFighters(c);
  assert.deepEqual(c.fighters.map((f) => [f.side, f.id, f.level]), [['blue', 'tempest-archon', 2], ['red', 'rhino-beetle', 1]]);
  assert.deepEqual(c.teams.blue, ['spitter']);
  takeClashPower(c, { id: 'mutiny', tier: 3 }); assert.ok(c.use('blue', 0));
  for (let i = 0; i < 300; i++) c.step(1 / 30);
  assert.equal(c.nectar.blue, CLASH.max); endClash(c, 'blue'); assert.equal(c.over, true);
});
