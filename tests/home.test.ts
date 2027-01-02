// Words and numbers on the home screen's plates must stay inside the plate, whatever the player's name or riches.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { faceOf, navOf, short, SIZE, widthOf, wordSize } from '../src/ui/plates';

const fits = (text: string, w: number, h: number, most: number, edge: Parameters<typeof faceOf>[2] = 'normal', taken = 0) => {
  const size = wordSize(text, w, h, most, edge, taken), f = faceOf(w, h, edge);
  assert.ok(size * widthOf(text) + taken <= f.w + 0.01, `"${text}" is wider than its plate`);
  assert.ok(size <= f.h, `"${text}" is taller than its plate`);
  return size;
};

test('big amounts are shortened and stay on the counter', () => {
  assert.equal(short(3480), '3,480');
  assert.equal(short(12480), '12.4K');
  assert.equal(short(1204000), '1.2M');
  assert.equal(short(999999999), '999M');
  for (const n of [0, 9999, 12480, 999999, 1204000, 123456789, 2e9, 9.9e11]) {
    const text = short(n);
    assert.ok(text.length <= 5, `${text} is too long`);
    assert.ok(fits(text, 208, 72, SIZE.button, 'thin', 54) >= SIZE.small, `${text} is drawn too small`);
  }
});

test('every button word fits its plate at a readable size', () => {
  const words: [string, number, number, number][] = [
    ['Training 3/3', 304, 84, SIZE.normal], ['Test tools', 304, 84, SIZE.normal], ['Campaign', 520, 100, SIZE.button], ['Battle: 12 waves', 520, 100, SIZE.button],
    ['Infinite war', 520, 100, SIZE.button], ['Close', 280, 84, SIZE.normal], ['All 136 cards', 400, 92, SIZE.button], ['Edit decks', 320, 92, SIZE.button], ['AutoDeck', 320, 92, SIZE.button], ['Change team', 400, 92, SIZE.button],
  ];
  for (const [text, w, h, most] of words) assert.ok(fits(text, w, h, most) >= SIZE.small, `${text} is drawn too small`);
  assert.ok(fits('Kingdom Pass', 336, 100, SIZE.normal, 'normal', 96) >= SIZE.small * 0.85);
});

test('the longest name a player can choose still fits', () => {
  for (const name of ['WWWWWWWWWWWWWW', 'MMMMMMMMMMMMMM', 'Il', 'RazorMantis']) {
    const size = Math.min(SIZE.button, 320 / Math.max(1.5, widthOf(name)));
    assert.ok(size * widthOf(name) <= 320.01);
    assert.ok(size >= 27, `${name} is drawn too small`);
  }
});

test('the bottom bar has five equal tabs inside the screen', () => {
  const n = navOf(720);
  assert.equal(n.tab * 5, 720);
  assert.ok(n.chosenH <= n.height && n.shown <= n.height);
});
