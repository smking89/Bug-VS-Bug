import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { GEAR_KINDS } from '../src/game/gear';
import { countBeaten, type Fame, GEAR_SKIN_IDS, GEAR_SKINS, heatOf, KIND_NAME, skinFrame, stageOf } from '../src/game/gearskins';
import { SKIN_IDS, SKINS } from '../src/game/shop';
import { Battle } from '../src/game/engine';
import { clean } from '../src/save';

const made = readFileSync('src/gearskins.generated.ts', 'utf8');
const frames = (id: string, kind: string) => Number(made.match(new RegExp(`'${id}-${kind}': .*?frames: (\\d+)`))?.[1]);
test('every skin has a picture for every item, and never asks for a frame that is not there', () => {
  for (const id of GEAR_SKIN_IDS) for (const kind of GEAR_KINDS) {
    const n = frames(id, kind); assert.ok(n > 0 && existsSync(`assets/art/gear-skins/${id}-${kind}.webp`), `${id} ${kind}`);
    assert.ok(KIND_NAME[GEAR_SKINS[id].kind]);
    for (let t = 0; t < 40; t += 0.37) for (const night of [false, true]) for (const beaten of [0, 5, 12, 99]) for (const heat of [0, 0.4, 1]) {
      const f = skinFrame(id, n, t, night, { beaten, heat, heatAt: t }); assert.ok(Number.isInteger(f) && f >= 0 && f < n, `${id} ${f}/${n}`);
    }
  }
});
test('every painted effect and sound a skin names exists', () => {
  for (const s of [...Object.values(GEAR_SKINS), ...SKIN_IDS.map((id) => SKINS[id])]) {
    if (s.burst) assert.ok(existsSync(`assets/art/fx/${s.burst}_play.webp`), s.burst);
    for (const x of s.sounds ?? []) assert.ok(existsSync(`assets/sfx/${x}.mp3`), x);
  }
});
test('beaten enemies heat a bug up, it cools down, and it grows', () => {
  const f: Fame = {}; for (let i = 0; i < 4; i++) countBeaten(f, 10);
  assert.equal(f.beaten, 4); assert.equal(heatOf(f, 10), 1); assert.equal(heatOf(f, 60), 0);
  assert.equal(stageOf(GEAR_SKINS.champion, 3), 0); assert.equal(stageOf(GEAR_SKINS.champion, 4), 1); assert.equal(stageOf(GEAR_SKINS.champion, 20), 3);
});
test('the bug that strikes the last blow is the one that counts it, also by its shots', () => {
  const b = new Battle('campaign', 3, ['spitter', 'rhino-beetle'], undefined, [], undefined, { spitter: { weapon: 'scythe-3' } });
  b.nectar = 999; b.place('spitter', 2, 0); b.startWave(); let last = 0;
  for (let i = 0; i < 9000 && !last; i++) { for (const e of b.enemies) { e.lane = 2; e.hp = Math.min(e.hp, 5); } b.step(1 / 30); for (const e of b.drainEvents()) if (e.type === 'hit' && e.last) last++; }
  assert.equal(last, 1); assert.equal(b.units[0].beaten, 1); assert.ok(heatOf(b.units[0], b.time) > 0);
});
test('only owned skins stay on after loading', () => {
  const s = clean({ gearSkins: ['lava', 'nope', 'constructor'], dressed: { cannon: 'lava', shell: 'gold', constructor: 'lava' } });
  assert.deepEqual([s.gearSkins, s.dressed], [['lava'], { cannon: 'lava' }]);
});
