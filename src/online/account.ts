// The player's account: cards, packs, friends and trades. All of it lives on the server. The game works
// without it, so every failure here ends in a word for the player, never in a crash.
import { useSyncExternalStore } from 'react';
import { getSave, onSave, restoreSave } from '../save';
import { call, ServerError, signIn, signOut } from './server';

export type Rarity = 'N' | 'R' | 'SR' | 'SSR' | 'UR';
export type Finish = 'normal' | 'foil' | 'full' | 'glass';
export interface Card { id: number; creature: string; rarity: Rarity; finish: Finish; stage: number; training: number; tradable: boolean; /** From a pack: the first of its kind, and how many there are now. */ fresh?: boolean; copy?: number }
export interface Account {
  id: string; name: string; friendCode: string; hasRecoveryCode: boolean; imported: boolean; savedAt: string | null;
  packs: Record<string, number>; /** An SSR or better comes at the latest in this many boosters. */ luckIn: number; dailyReady: boolean;
  /** Set while a new account still waits before it can trade. */ tradesFrom: string | null; tradesLeft: number;
  /** Friend requests and open trades that wait for this player. */ requests: number; trades: number;
}
export interface Friend { id: string; name: string; state: 'friend' | 'asked' | 'asks'; seenAt: string | null; trade: string | null }
export interface Trade { id: string; version: number; friend: { id: string; name: string }; state: 'open' | 'done' | 'cancelled'; mine: Card[]; theirs: Card[]; myYes: boolean; theirYes: boolean }
export interface Opened { packs: { cards: Card[]; god: boolean; best: Rarity }[]; luckIn: number }
export interface Online { state: 'starting' | 'on' | 'off'; /** Why it is off, in the server's word. */ why?: string; account?: Account; cards: Card[] }

let now: Online = { state: 'off', why: 'not_started', cards: [] };
const heard = new Set<() => void>();
const set = (change: Partial<Online>) => { now = { ...now, ...change }; heard.forEach((l) => l()); };
export const getOnline = () => now;
export const useOnline = () => useSyncExternalStore((l) => { heard.add(l); return () => { heard.delete(l); }; }, getOnline, getOnline);
const why = (e: unknown) => (e instanceof ServerError ? e.code : 'offline');

const RANK: Rarity[] = ['N', 'R', 'SR', 'SSR', 'UR'];
/** What a side of a trade is worth: its rarities in order. Both sides must match. */
export const worthOf = (cards: Card[]) => cards.map((c) => c.rarity).sort((a, b) => RANK.indexOf(a) - RANK.indexOf(b)).join(' ');
export const FINISH_NAME: Record<Finish, string> = { normal: '', foil: 'Foil', full: 'Full art', glass: 'Glass' };

let starting: Promise<void> | undefined;
/** Signs in and fetches the account. Safe to call again at any time. */
export function connect() {
  return (starting ??= (async () => {
    if (now.state !== 'on') set({ state: 'starting', why: undefined });
    try {
      await signIn();
      const save = getSave();
      let account = await call<Account>('start_account', { p_name: save.name });
      // Creatures used before accounts existed come along, once. They can't be traded.
      if (!account.imported) await call('import_creatures', { p_creatures: [...new Set(save.layouts.flatMap((l) => [...l.team, ...l.guard]))] });
      if (!account.savedAt) await call('put_save', { p_save: save });
      if (save.name && save.name !== account.name) account = { ...account, name: await call<string>('set_my_name', { p_name: save.name }) };
      set({ state: 'on', account, cards: await call<Card[]>('my_cards') });
    } catch (e) { set({ state: 'off', why: why(e) }); }
  })().finally(() => { starting = undefined; }));
}
export async function refresh() {
  if (now.state !== 'on') return connect();
  try { const [account, cards] = await Promise.all([call<Account>('my_account'), call<Card[]>('my_cards')]); set({ account, cards }); } catch (e) { if (why(e) === 'no_account') { set({ state: 'off' }); await connect(); } }
}

// The device's save is copied to the server a few seconds after it last changed.
let waiting: ReturnType<typeof setTimeout> | undefined, restoring = false;
onSave(() => {
  if (now.state !== 'on' || restoring) return;
  clearTimeout(waiting);
  waiting = setTimeout(() => {
    const save = getSave();
    call('put_save', { p_save: save }).catch(() => {});
    if (save.name && save.name !== now.account?.name) call<string>('set_my_name', { p_name: save.name }).then((name) => now.account && set({ account: { ...now.account, name } }), () => {});
  }, 4000);
});

/** A request keeps its number until it is answered, so a pack opened on a bad connection is never opened twice. */
const asked: Record<string, string> = {};
const number = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
export async function openPack(pack: string) {
  const opened = await call<Opened>('open_pack', { p_pack: pack, p_request: (asked[pack] ??= number()) });
  delete asked[pack];
  await refresh();
  return opened;
}
/** Asks for a pack that was earned. The server decides: null means not this time. */
export async function claim(reward: string, ref: string = number()) {
  const got = await call<{ pack: string | null; why?: string }>('claim_reward', { p_reward: reward, p_ref: ref });
  if (got.pack) await refresh();
  return got;
}
/** After a battle is won. Quiet when the player is offline or has had the day's packs. */
export const wonBattle = (kind: 'win' | 'boss' | 'campaign', ref: string = number()) => (now.state === 'on' ? claim(kind, ref).then((g) => g.pack, () => null) : Promise.resolve(null));

export const friends = () => call<Friend[]>('my_friends');
export const askFriend = (code: string) => call<'asked' | 'friends'>('ask_friend', { p_code: code });
export const acceptFriend = (id: string) => call('accept_friend', { p_player: id });
export const removeFriend = (id: string) => call('remove_friend', { p_player: id });
export const friendCards = (id: string) => call<Card[]>('friend_cards', { p_friend: id });
export const startTrade = (friend: string) => call<Trade>('start_trade', { p_friend: friend });
export const seeTrade = (id: string) => call<Trade>('see_trade', { p_trade: id });
export const offerCards = (id: string, cards: number[]) => call<Trade>('offer_cards', { p_trade: id, p_cards: cards });
export const confirmTrade = (id: string, version: number) => call<Trade>('confirm_trade', { p_trade: id, p_version: version });
export const cancelTrade = (id: string) => call('cancel_trade', { p_trade: id });

/** Shown once: with it the account can be moved to another phone. */
export async function makeRecoveryCode() {
  const code = await call<string>('make_recovery_code');
  if (now.account) set({ account: { ...now.account, hasRecoveryCode: true } });
  return code;
}
/** Brings an account to this device, with its cards and its saved game. The account this device had is gone. */
export async function useRecoveryCode(code: string) {
  const account = await call<Account>('use_recovery_code', { p_code: code });
  const save = await call<unknown>('get_save');
  restoring = true;
  try { if (save) restoreSave(save); } finally { restoring = false; }
  set({ state: 'on', account, cards: await call<Card[]>('my_cards') });
}
export async function deleteAccount() {
  await call('delete_my_account');
  await signOut();
  set({ state: 'off', why: 'deleted', account: undefined, cards: [] });
}

/** What the server's refusals mean, for the player. */
export const WORDS: Record<string, string> = {
  offline: "Can't reach the server. Check your connection and try again.",
  closed: 'The server is not open yet.', too_fast: 'Too many tries. Wait a minute.', not_started: 'Connecting…', signed_out: 'Signed out. Try again.', deleted: 'Your account is deleted.',
  wrong_friend_code: 'Nobody has that friend code.', thats_you: 'That is your own code.', too_many_friends: 'One of you has too many friends already.',
  not_friends: 'You are not friends anymore.', no_trade: 'This trade is gone.', trade_over: 'This trade is over.', offer_changed: 'The offer changed. Look again, then confirm.',
  card_not_tradable: "That card can't be traded.", card_gone: 'One of the cards is no longer there.', too_many_cards: 'That is the most cards for one trade.',
  not_fair: 'Both sides must give the same rarities.', you_wait: 'New accounts wait a week before trading.', friend_waits: 'Your friend is too new to trade yet.',
  enough_trades: 'That was your last trade for today.', friend_enough_trades: 'Your friend has no trades left today.',
  no_pack: 'You have no pack of that kind.', no_reward: 'Nothing to collect here.', wrong_code: 'That recovery code is not right.', bad_name: 'Choose a name first.',
};
export const wordsFor = (e: unknown) => WORDS[why(e)] ?? 'Something went wrong. Try again.';
