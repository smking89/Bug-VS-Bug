// The card binders: one book per kingdom, and in it one row of three pockets per creature, for its three
// evolutions. A page is three rows. Placing a card only records that it is in the book: the card stays in the
// collection, usable in decks, and spare copies stay free to trade. Prizes are coins, never strength.
// Pure rules: the list of painted cards comes in from outside, so tests need no pictures.

export type BookId = 'insect' | 'arachnid' | 'reptile' | 'hybrid' | 'apex' | 'royal';
/** One painted card, as art.ts lists them. */
export interface Painted { id: string; kind: 'bug' | 'reptile' | 'hybrid' | 'guardian'; name: string; rarity: string; stage: number }
/** One card a player owns, as the server and the test kit give them. */
export interface Held { creature: string; stage: number; tradable?: boolean }
export interface Pocket { /** "rhino-beetle:2" */ key: string; creature: string; stage: number; /** Its number in the book, from 1. */ n: number; name: string; rarity: string; /** Not painted yet: shown closed, never counted. */ later?: boolean }
export interface Page { pockets: Pocket[] }
export interface Book { id: BookId; name: string; pages: Page[]; /** Nothing painted for it yet. */ locked: boolean }
/** What the player has put in, and the pages already paid for. Kept on the device (src/book.ts). */
export interface Binder { placed: string[]; paid: string[] }

export const BOOKS: { id: BookId; name: string }[] = [
  { id: 'insect', name: 'Insect Kingdom' }, { id: 'arachnid', name: 'Arachnid Kingdom' }, { id: 'reptile', name: 'Reptile Kingdom' },
  { id: 'hybrid', name: 'Hybrids' }, { id: 'apex', name: 'Apex Guardians' }, { id: 'royal', name: 'Royals' },
];
export const ROWS = 3, STAGES = 3, PAGE = ROWS * STAGES;
/** Claude's numbers, not approved by koba. */
export const PAGE_COINS = 300, BOOK_COINS = 2000;
const RANK = ['N', 'R', 'SR', 'SSR', 'UR'];
const ARACHNID = /spider|scorpion|tarantula|weaver/;
/** Painted as bugs so far, but they belong with the reptiles and their neighbors. */
const COLD_BLOODED = /^(jadehorn|emberfang|dewdart-frog|dunehood-cobra|mirejaw|thunderclub-shrimp)$/;

export function bookOf(c: Pick<Painted, 'id' | 'kind'>): BookId {
  if (c.kind === 'guardian') return 'apex';
  if (c.kind === 'hybrid') return 'hybrid';
  if (c.kind === 'reptile' || COLD_BLOODED.test(c.id)) return 'reptile';
  return ARACHNID.test(c.id) ? 'arachnid' : 'insect';
}
export const keyOf = (creature: string, stage: number) => `${creature}:${stage}`;

/** Every book with its pages, commons first. A creature keeps its row and its numbers when new cards are painted after it only if it sorts the same, so the order is by rarity, then by the first form's name. */
export function booksOf(cards: Painted[]): Book[] {
  return BOOKS.map(({ id, name }) => {
    const mine = cards.filter((c) => bookOf(c) === id), firsts = mine.filter((c) => c.stage === 1)
      .sort((a, b) => RANK.indexOf(a.rarity) - RANK.indexOf(b.rarity) || a.name.localeCompare(b.name));
    const pockets: Pocket[] = firsts.flatMap((f, row) => Array.from({ length: STAGES }, (_, s) => {
      const card = mine.find((c) => c.id === f.id && c.stage === s + 1);
      return { key: keyOf(f.id, s + 1), creature: f.id, stage: s + 1, n: row * STAGES + s + 1, name: card?.name ?? f.name, rarity: f.rarity, ...(card ? null : { later: true }) };
    }));
    const pages: Page[] = [];
    for (let i = 0; i < pockets.length; i += PAGE) pages.push({ pockets: pockets.slice(i, i + PAGE) });
    return { id, name, pages, locked: !pockets.length };
  });
}

/** The pockets a player's cards can fill: an evolved card has been every form before it. */
export function ownedOf(cards: Held[]): Set<string> {
  const best = new Map<string, number>();
  for (const c of cards) best.set(c.creature, Math.max(best.get(c.creature) ?? 0, Math.min(STAGES, Math.max(1, Math.floor(c.stage) || 1))));
  const out = new Set<string>();
  for (const [creature, stage] of best) for (let s = 1; s <= stage; s++) out.add(keyOf(creature, s));
  return out;
}
/** Copies beyond the first of each creature that may be traded: the "+2" a friend sees. */
export function sparesOf(cards: Held[]): Map<string, number> {
  const all = new Map<string, number>(), free = new Map<string, number>();
  for (const c of cards) { all.set(c.creature, (all.get(c.creature) ?? 0) + 1); if (c.tradable) free.set(c.creature, (free.get(c.creature) ?? 0) + 1); }
  const out = new Map<string, number>();
  for (const [creature, n] of all) { const spare = Math.min(n - 1, free.get(creature) ?? 0); if (spare > 0) out.set(creature, spare); }
  return out;
}
const real = (p: Pocket) => !p.later;
/** The new cards waiting to go in, in the order the book takes them: page by page, pocket by pocket. */
export function waiting(books: Book[], owned: Set<string>, binder: Binder): { book: BookId; page: number; pocket: Pocket }[] {
  const placed = new Set(binder.placed);
  return books.flatMap((b) => b.pages.flatMap((pg, page) => pg.pockets.filter((p) => real(p) && owned.has(p.key) && !placed.has(p.key)).map((pocket) => ({ book: b.id, page, pocket }))));
}
export const pageId = (book: BookId, page: number) => `${book}/${page}`;
const full = (pockets: Pocket[], placed: Set<string>) => pockets.some(real) && pockets.filter(real).every((p) => placed.has(p.key));
export const pageFull = (page: Page, placed: Set<string>) => full(page.pockets, placed);
export const rowFull = (page: Page, row: number, placed: Set<string>) => full(page.pockets.slice(row * STAGES, row * STAGES + STAGES), placed);
export const bookFull = (book: Book, placed: Set<string>) => !book.locked && book.pages.every((p) => pageFull(p, placed));
export function countOf(book: Book, placed: Set<string>) { const all = book.pages.flatMap((p) => p.pockets).filter(real); return { placed: all.filter((p) => placed.has(p.key)).length, of: all.length }; }

/** Puts one owned card in. Says what it completed and what it pays; a page and a book pay once. */
export function place(books: Book[], owned: Set<string>, binder: Binder, key: string): { binder: Binder; row: boolean; page: boolean; book: boolean; coins: number } | null {
  if (!owned.has(key) || binder.placed.includes(key)) return null;
  for (const b of books) for (const [i, pg] of b.pages.entries()) {
    const at = pg.pockets.findIndex((p) => p.key === key && real(p));
    if (at < 0) continue;
    const placed = new Set([...binder.placed, key]), paid = [...binder.paid];
    let coins = 0;
    const page = pageFull(pg, placed) && !paid.includes(pageId(b.id, i)), book = bookFull(b, placed) && !paid.includes(b.id);
    if (page) { paid.push(pageId(b.id, i)); coins += PAGE_COINS; }
    if (book) { paid.push(b.id); coins += BOOK_COINS; }
    return { binder: { placed: [...placed], paid }, row: rowFull(pg, Math.floor(at / STAGES), placed), page, book, coins };
  }
  return null;
}
/** Whatever was stored, made safe to use: only pockets that exist, each once. */
export function cleanBinder(raw: unknown, books: Book[]): Binder {
  const from = (raw && typeof raw === 'object' ? raw : {}) as Partial<Binder>;
  const keys = new Set(books.flatMap((b) => b.pages.flatMap((p) => p.pockets.filter(real).map((x) => x.key))));
  const pages = new Set(books.flatMap((b) => [b.id as string, ...b.pages.map((_, i) => pageId(b.id, i))]));
  const list = (v: unknown, ok: Set<string>) => [...new Set(Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string' && ok.has(k)) : [])];
  return { placed: list(from.placed, keys), paid: list(from.paid, pages) };
}
