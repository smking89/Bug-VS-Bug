// The sound system against a pretend Android, which stops playing once too many players are held.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

let opened = 0, played = 0, held = 0, most = 0, dropped = 0;
class Player {
  volume = 1; loop = false; playing = false; freed = false; private heard?: (s: { error: string | null }) => void;
  constructor() { opened++; held++; most = Math.max(most, held); }
  addListener(_: string, f: (s: { error: string | null }) => void) { this.heard = f; }
  play() { assert.ok(!this.freed, 'plays only what it still holds'); if (held > 30) { dropped++; this.heard?.({ error: 'no decoder' }); } }
  pause() {} seekTo() { played++; assert.ok(!this.freed); return Promise.resolve(); }
  remove() {} release() { assert.ok(!this.freed, 'freed once'); this.freed = true; held--; }
}
mock.module('expo-audio', { namedExports: { createAudioPlayer: () => new Player(), setAudioModeAsync: () => Promise.resolve() } });
mock.module('react-native', { namedExports: { Platform: { OS: 'android' } } });
mock.module('expo-asset', { namedExports: { Asset: { fromModule: () => ({ downloadAsync: () => Promise.resolve({}) }) } } });

test('a long battle never holds more sounds than a phone can', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  const { createRequire } = await import('node:module');
  for (const e of ['.mp3', '.wav', '.m4a', '.webp', '.png', '.jpg']) createRequire(import.meta.url).extensions[e] = (m) => { m.exports = 1; };
  const { playSfx, readySound, setAmbience, warmSfx } = await import('../src/audio/sfx');
  await readySound();
  const { sfx } = await import('../assets/sfx');
  const names = Object.keys(sfx);
  for (let i = 0; i < 5000; i++) {
    t.mock.timers.tick(100);
    playSfx(names[(i * 7919) % names.length]);
    if (i % 40 === 0) { setAmbience((['clear', 'rain', 'sandstorm', 'blizzard'] as const)[(i / 40) % 4]); warmSfx(names[i % names.length]); }
  }
  assert.ok(played > 3000, `${played} heard`);
  // Opening a player stops the whole game for a moment, so a battle may not open any for its short sounds.
  assert.ok(opened < 140, `${opened} opened`);
  assert.ok(most <= 10, `${most}`);
  assert.equal(dropped, 0);
});
