// The card binders: rows of three evolutions, what a player's cards can fill, and prizes paid once.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bookOf, booksOf, cleanBinder, countOf, keyOf, ownedOf, PAGE_COINS, BOOK_COINS, type Painted, place, sparesOf, waiting } from '../src/game/book';

const three = (id: string, rarity: string, kind: Painted['kind'] = 'bug', stages = 3): Painted[] => Array.from({ length: stages }, (_, s) => ({ id, kind, name: `${id} ${s + 1}`, rarity, stage: s + 1 }));
const CARDS = [...three('rhino-beetle', 'R'), ...three('ant-swarm', 'N'), ...three('glow-scorpion', 'SR'), ...three('web-weaver', 'R'), ...three('emberfang', 'UR', 'reptile', 1), ...three('gold', 'UR', 'guardian', 1), ...three('scorpwasp', 'SSR', 'hybrid', 2)];
const books = booksOf(CARDS), book = (id: string) => books.find((b) => b.id === id)!;

test('every creature goes to one book, and a row is its three evolutions', () => {
  assert.equal(bookOf({ id: 'web-weaver', kind: 'bug' }), 'arachnid');
  assert.equal(bookOf({ id: 'jadehorn', kind: 'bug' }), 'reptile');
  assert.equal(bookOf({ id: 'scorpwasp', kind: 'hybrid' }), 'hybrid');
  const insect = book('insect');
  assert.deepEqual(insect.pages[0].pockets.map((p) => p.key), ['ant-swarm:1', 'ant-swarm:2', 'ant-swarm:3', 'rhino-beetle:1', 'rhino-beetle:2', 'rhino-beetle:3']);
  assert.deepEqual(insect.pages[0].pockets.map((p) => p.n), [1, 2, 3, 4, 5, 6]);
  assert.equal(book('royal').locked, true);
  // Forms that aren't painted keep their pocket, closed, and are never counted.
  assert.deepEqual(book('reptile').pages[0].pockets.map((p) => !!p.later), [false, true, true]);
  assert.deepEqual(countOf(book('reptile'), new Set()), { placed: 0, of: 1 });
});

test('an evolved card fills the pockets of the forms before it; spares are tradable copies beyond the first', () => {
  const held = [{ creature: 'rhino-beetle', stage: 2, tradable: true }, { creature: 'rhino-beetle', stage: 1, tradable: true }, { creature: 'rhino-beetle', stage: 1, tradable: false }, { creature: 'ant-swarm', stage: 1, tradable: true }];
  assert.deepEqual([...ownedOf(held)].sort(), ['ant-swarm:1', 'rhino-beetle:1', 'rhino-beetle:2']);
  assert.deepEqual([...sparesOf(held)], [['rhino-beetle', 2]]);
  assert.deepEqual(waiting(books, ownedOf(held), { placed: ['rhino-beetle:1'], paid: [] }).map((w) => w.pocket.key), ['ant-swarm:1', 'rhino-beetle:2']);
});

test('placing needs the card, works once, and a full page and a full book pay once', () => {
  const owned = ownedOf([{ creature: 'emberfang', stage: 1 }, { creature: 'ant-swarm', stage: 3 }]);
  let binder = { placed: [] as string[], paid: [] as string[] };
  assert.equal(place(books, owned, binder, 'rhino-beetle:1'), null);
  const a = place(books, owned, binder, 'ant-swarm:1')!; binder = a.binder;
  assert.deepEqual([a.row, a.page, a.coins], [false, false, 0]);
  assert.equal(place(books, owned, binder, 'ant-swarm:1'), null);
  binder = place(books, owned, binder, 'ant-swarm:2')!.binder;
  assert.equal(place(books, owned, binder, 'ant-swarm:3')!.row, true);
  // Emberfang is alone in its book: its one painted pocket fills the row, the page and the book.
  const e = place(books, owned, binder, 'emberfang:1')!;
  assert.deepEqual([e.row, e.page, e.book, e.coins], [true, true, true, PAGE_COINS + BOOK_COINS]);
  assert.equal(place(books, owned, e.binder, 'emberfang:2'), null);
  assert.deepEqual(e.binder.paid, ['reptile/0', 'reptile']);
});

test('a stored binder keeps only pockets and pages that exist', () => {
  assert.deepEqual(cleanBinder({ placed: ['ant-swarm:1', 'ant-swarm:1', 'nobody:1', 'emberfang:2', 7], paid: ['insect/0', 'insect/9', 'reptile', 'constructor'] }, books), { placed: ['ant-swarm:1'], paid: ['insect/0', 'reptile'] });
  assert.deepEqual(cleanBinder(null, books), { placed: [], paid: [] });
  assert.equal(keyOf('a', 2), 'a:2');
});
