// The 25 bugs with a talent of their own: what each does under its weather, by day and at night.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type BugId, BUGS, formOf, isComing, RECIPES, UNITS, type EnemyId, type UnitId } from '../src/game/data';
import { Battle, type GameEvent } from '../src/game/engine';
import { tryBug } from '../src/game/cheats';
import { rivalTeam } from '../src/game/clash';
import { tuned } from '../src/game/tuned';
import type { Weather } from '../src/game/types';

const DT = 1 / 30;
/** A battle under a chosen sky, with a wave on but nobody coming by themselves. */
function scene(weather: Weather = 'fog', night = false) {
  const b = new Battle('infinite', 5);
  b.weather = weather; b.testNight = night; b.wave = 1; b.phase = 'wave';
  b.spawns = [{ at: 1e9, id: 'fly', lane: 0 }];
  const put = (id: BugId, lane: number, col: number, level = 1) => {
    b.team = ['spitter']; b.nectar = 999; b.readyAt.spitter = 0;
    assert.equal(b.place('spitter', lane, col), 'ok');
    const u = b.unitAt(lane, col)!, hp = formOf(id, level).hp;
    b.nectar = 0;
    return Object.assign(u, { id, level, hp, maxHp: hp, spent: 100 });
  };
  const foe = (id: EnemyId, lane: number, x: number, hp?: number) => {
    (b as unknown as { spawn: (id: EnemyId, lane: number, build: undefined, x: number) => void }).spawn(id, lane, undefined, x);
    const e = b.enemies[b.enemies.length - 1];
    if (hp) e.hp = e.maxHp = hp;
    return e;
  };
  const seen: GameEvent[] = [];
  const run = (seconds: number) => { for (let t = 0; t < seconds; t += DT) { b.step(DT); seen.push(...b.drainEvents()); } };
  const did = (feat: string) => seen.filter((e) => e.type === 'feat' && e.feat === feat).length;
  return { b, put, foe, run, seen, did };
}
const DUMMY = 1e6;
/** Damage to one enemy that never dies, in so many seconds. */
function harm(id: BugId, weather: Weather, night: boolean, enemy: EnemyId = 'stag-beetle', x = 4.4, seconds = 12, level = 1) {
  const s = scene(weather, night);
  s.put(id, 2, 3, level); const e = s.foe(enemy, 2, x, DUMMY); s.b.testUndying = true;
  s.run(seconds);
  return DUMMY - e.hp;
}

test('day and night take turns every three waves; zombie nights are always dark', () => {
  const b = new Battle('infinite', 1), nights: boolean[] = [];
  for (let w = 1; w <= 9; w++) { b.phase = 'prep'; b.wave = w - 1; const before = b.night; b.startWave(); assert.equal(b.night, before); nights.push(b.night); }
  assert.deepEqual(nights, [false, false, false, true, true, true, false, false, false]);
  assert.equal(new Battle('zombie').night, true);
});

test('new bugs stay out of ordinary play until they are painted, but the test tools have them all', () => {
  for (const [p, q, h] of RECIPES.slice(-5)) {
    const { b, put } = scene();
    const [x, y] = [put(p, 2, 1), put(q, 2, 2)];
    if (isComing(h)) assert.equal(b.mergeResult(x, y), null);
    b.testNew = true;
    assert.equal(b.mergeResult(x, y)?.id, h);
  }
  for (let i = 0; i < 60; i++) for (const id of rivalTeam()) assert.ok(!isComing(id));
  const b = new Battle('campaign', 1);
  for (const id of (Object.keys(BUGS) as BugId[]).slice(0, 20)) tryBug(b, id);
  assert.equal(b.units.length, 20);
});

test('every special weather or hour makes its bug better at something', () => {
  for (const id of Object.keys(BUGS) as BugId[]) for (const w of BUGS[id].when ?? []) for (let level = 1; level <= (id in UNITS ? 3 : 2); level++) {
    const sky = { weather: w.weather?.[0] ?? 'fog' as Weather, night: w.night ?? false }, off = { weather: 'toxic-rain' as Weather, night: !sky.night };
    if (BUGS[id].when!.some((o) => o.weather?.includes(off.weather))) off.weather = 'fog';
    const on = tuned(id, level, undefined, sky), plain = formOf(id, level);
    assert.notDeepEqual(on, plain, `${id}: ${w.note}`);
    assert.ok(on.damage >= plain.damage && on.every <= plain.every && (on.makes ?? 0) >= (plain.makes ?? 0) && on.range >= plain.range, id);
    for (const k of ['stun', 'blows', 'guard', 'regen'] as const) assert.ok((on[k] ?? 0) >= (plain[k] ?? 0), `${id} ${level} ${k}`);
    assert.ok((on.aura?.radius ?? 0) >= (plain.aura?.radius ?? 0));
  }
});

test('Nectar bugs: Glow Grub pays at night, Dewdrop Aphid in the rain', () => {
  const made = (id: BugId, weather: Weather, night: boolean) => { const s = scene(weather, night); s.put(id, 2, 0); s.run(30); return s.seen.reduce((n, e) => n + (e.type === 'nectar-made' ? e.amount : 0), 0); };
  assert.ok(made('glow-grub', 'fog', true) >= made('glow-grub', 'fog', false) * 2.5);
  assert.ok(made('dewdrop-aphid', 'rain', false) > made('dewdrop-aphid', 'fog', false) * 2);
});

test('auras: marked enemies take more, moonlight speeds up neighbors, a lantern lends double hits and clears fog', () => {
  const near = (id: BugId | null, weather: Weather, night: boolean, shooter: BugId = 'spitter') => {
    const s = scene(weather, night);
    s.put(shooter, 2, 3); if (id) s.put(id, 3, 3);
    const e = s.foe('stag-beetle', 2, 5, DUMMY); e.stunUntil = 1e9;
    s.run(20);
    return { done: DUMMY - e.hp, s };
  };
  assert.ok(near('glow-grub', 'fog', false).done > near(null, 'fog', false).done * 1.2);
  assert.ok(near('eclipse-moth', 'toxic-rain', true).done > near(null, 'toxic-rain', true).done * 1.2);
  assert.ok(near('lantern-beetle', 'rain', true).s.did('double') > 0);
  // Wind bugs are weaker in fog, unless they stand in the lantern's light.
  assert.ok(near('lantern-beetle', 'fog', false, 'frostbite-weevil').done >= near(null, 'fog', false, 'frostbite-weevil').done);
  assert.ok(near('lantern-beetle', 'fog', false, 'whirlwind-lacewing').done > near(null, 'fog', false, 'whirlwind-lacewing').done * 1.05);
});

test('fighters: Pillbug curls up, Flea and Cicada like the sun, Cricket needs thunder, Weevil and Scarab stop enemies', () => {
  const bitten = (weather: Weather) => { const s = scene(weather); const u = s.put('pebble-pillbug', 2, 3); s.foe('black-widow', 2, 4, DUMMY); s.run(4); return u.maxHp - u.hp; };
  assert.ok(bitten('sandstorm') < bitten('fog') * 0.6);
  assert.ok(harm('cinder-flea', 'heatwave', false) > harm('cinder-flea', 'fog', false) * 1.7);
  assert.ok(harm('leafhopper-scout', 'fog', false) > harm('leafhopper-scout', 'fog', true) * 1.2);
  assert.ok(harm('static-cricket', 'thunderstorm', false, 'stag-beetle', 8.5, 4) > 0);
  assert.equal(harm('static-cricket', 'fog', false, 'stag-beetle', 8.5, 4), 0);
  const s = scene('blizzard'); s.put('frostbite-weevil', 2, 0); const e = s.foe('stag-beetle', 2, 6, DUMMY); s.run(3);
  assert.ok(s.did('stun') > 0 && e.frozen);
  // Sand stops a charging boss.
  const c = scene('fog'); c.put('mirage-scarab', 2, 2); const g = c.foe('boss-goliath-stag', 2, 5.5); g.windAt = 0; g.chargeAt = undefined; c.run(3.5);
  assert.ok(c.seen.some((x) => x.type === 'charge-stopped'));
});

test('Blight Roach and Acid Bombardier leave puddles that burn the next enemy too', () => {
  for (const id of ['blight-roach', 'acid-bombardier'] as BugId[]) {
    const s = scene('fog'); s.put(id, 2, 2); s.foe('fly', 2, 5, 5); s.run(4);
    assert.ok(s.b.pools.length > 0 || s.did('pool') > 0, id);
    s.b.units = []; s.b.enemies = []; s.b.pools = [{ key: 1, lane: 2, x: 5, until: s.b.time + 2, rate: 10 }];
    const e = s.foe('fly', 2, 5, 500); s.run(1); assert.ok(e.hp < 500);
  }
  const s = scene('toxic-rain'); const u = s.put('blight-roach', 2, 2); u.hp = 100; s.run(5); assert.ok(u.hp > 200);
});

test('the Trapdoor Spider lets small ones pass, and springs once on a heavy one', () => {
  const s = scene('fog'); const u = s.put('trapdoor-spider', 2, 3);
  const fly = s.foe('fly', 2, 4.2); s.run(3);
  assert.ok(u.hidden && u.hp === u.maxHp && fly.x < 3.2 && fly.hp === fly.maxHp);
  const big = s.foe('armored-rhino', 2, 4.2, 5000); s.run(5);
  assert.equal(s.did('trap'), 1); assert.ok(big.hp < 4800);
});

test('Solstice Cicada tears off armor by day, Permafrost Earwig shatters what is slowed, the Leech shares', () => {
  assert.ok(harm('solstice-cicada', 'fog', false, 'boss-goliath-stag') > harm('solstice-cicada', 'fog', true, 'boss-goliath-stag') * 1.25);
  const s = scene('blizzard'); s.put('permafrost-earwig', 2, 3); const e = s.foe('stag-beetle', 2, 4.2, DUMMY); s.b.testUndying = true; s.run(3); const slow0 = DUMMY - e.hp;
  const t = scene('blizzard'); t.put('permafrost-earwig', 2, 3); const f = t.foe('stag-beetle', 2, 4.2, DUMMY); t.b.testUndying = true; f.slowUntil = 1e9; f.slowFactor = 0.6; t.run(3);
  assert.ok(DUMMY - f.hp > slow0 * 3 && t.did('shatters') > 0);
  const l = scene('rain'); const me = l.put('mire-leech', 2, 3), friend = l.put('rhino-beetle', 1, 3); me.hp = 300; friend.hp = 300; l.foe('stag-beetle', 2, 4.2, DUMMY).stunUntil = 1e9; l.run(3);
  assert.ok(me.hp > 320 && friend.hp > 320);
});

test('the Lacewing blows light enemies back but not heavy ones, and not forever', () => {
  const s = scene('fog'); s.put('whirlwind-lacewing', 2, 0); const e = s.foe('fly', 2, 5, DUMMY); s.run(2.5); assert.ok(e.x > 5.5);
  let least = 9; for (let i = 0; i < 60; i++) { s.run(1); least = Math.min(least, e.x); } assert.ok(least < 3, `${least}`);
  const h = scene('fog'); h.put('whirlwind-lacewing', 2, 0); const big = h.foe('armored-rhino', 2, 5, DUMMY); h.run(3); assert.ok(big.x < 5);
});

test('Sunburst Jewel Wasp burns the whole lane, most of all in clear skies', () => {
  const s = scene('clear'); s.put('sunburst-wasp', 2, 0); const line = [3, 5, 7].map((x) => s.foe('stag-beetle', 2, x, DUMMY)); s.run(4);
  assert.ok(line.every((e) => e.hp < DUMMY) && s.did('beam') > 0);
  assert.ok(harm('sunburst-wasp', 'clear', false) > harm('sunburst-wasp', 'fog', true) * 1.8);
});

test('the Mammoth slows three lanes in a blizzard and only its own otherwise', () => {
  const slowed = (w: Weather) => { const s = scene(w); s.put('glacier-mammoth', 2, 3); const es = [0, 1, 2, 3].map((l) => s.foe('stag-beetle', l, 5, DUMMY)); s.run(1); return es.map((e) => e.slowUntil > s.b.time); };
  assert.deepEqual(slowed('blizzard'), [false, true, true, true]);
  assert.deepEqual(slowed('fog'), [false, false, true, false]);
});

test('the Termite Queen sends soldiers that march, fight, block and are never more than three', () => {
  const s = scene('fog'); s.put('storm-termite-queen', 2, 1); s.run(60);
  assert.equal(s.b.troops.length, 3); assert.ok(s.b.troops[0].x > 7);
  const e = s.foe('stag-beetle', 2, 8.6, DUMMY); s.run(6);
  assert.ok(e.hp < DUMMY && e.x > 7.5 && s.b.troops.some((t) => t.hp < t.maxHp));
  const count = (w: Weather) => { const q = scene(w); q.put('storm-termite-queen', 2, 1); q.run(8); return q.did('soldier'); };
  assert.ok(count('rain') > count('fog'));
});

test('the five UR hybrids: cleave and reflect, two attacks in turn, a whole meal, a lawn full of lightning, frost then fire', () => {
  const m = scene('fog'); m.put('mantis-sovereign', 2, 3); const three = [1, 2, 3].map((l) => m.foe('stag-beetle', l, 4.2, DUMMY)); m.run(4);
  assert.ok(three.every((e) => e.hp < DUMMY) && m.did('reflect') > 0);
  const so = scene('fog'); so.put('solaris-monarch', 2, 2); so.foe('stag-beetle', 2, 5, DUMMY); so.run(6); assert.ok(so.did('beam') > 0 && so.did('cleave') > 0);
  const w = scene('sandstorm'); w.put('cataclysm-worm', 2, 3); w.foe('shield-termite', 2, 4.2); const side = w.foe('stag-beetle', 1, 4.5, DUMMY); w.run(2);
  assert.ok(w.did('swallow') === 1 && w.did('quake') > 0 && side.hp < DUMMY && w.b.enemies.length === 1);
  const boss = scene('fog'); boss.put('cataclysm-worm', 2, 3); boss.foe('boss-tyrant', 2, 4.2); boss.run(3); assert.equal(boss.did('swallow'), 0);
  const a = scene('thunderstorm'); a.put('tempest-archon', 2, 0); const all = [0, 1, 2, 3, 4].map((l) => a.foe('stag-beetle', l, 6, DUMMY)); a.run(3); assert.ok(all.every((e) => e.hp < DUMMY));
  const c = scene('fog'); c.put('crystalline-behemoth', 2, 3); c.foe('stag-beetle', 2, 4.4, DUMMY); c.run(6); assert.ok(c.did('stun') > 0 && c.did('shatters') > 0);
});

test('balance: for its price, no new bug hits far harder than the old ones', () => {
  const value = (id: UnitId, w: Weather, n: boolean) => harm(id, w, n, 'fly', 4.2, 15) / UNITS[id].cost;
  const old = (Object.keys(UNITS) as UnitId[]).filter((id) => !UNITS[id].rarity && UNITS[id].damage).map((id) => value(id, 'fog', false)), top = Math.max(...old); console.log('old', old.map((n) => n.toFixed(1)).sort().join(' '));
  for (const id of (Object.keys(UNITS) as UnitId[]).filter((i) => UNITS[i].rarity && UNITS[i].damage && !UNITS[i].lurks)) {
    const usual = value(id, 'fog', false), best = Math.max(...(UNITS[id].when ?? []).map((x) => value(id, x.weather?.[0] ?? 'fog', x.night ?? false)), usual);
    console.log(id, usual.toFixed(1), best.toFixed(1), 'old best', top.toFixed(1));
    assert.ok(usual <= top * 1.15 && best <= top * 2.2, `${id} ${usual} ${best} of ${top}`);
  }
});
