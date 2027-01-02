// The same journey against the real server, as the game makes it: guest sign-in, packs, friends, a trade,
// a move to a new phone. Every test player deletes their own account at the end.
//   node supabase/tests/live.mjs      (behind a proxy: NODE_USE_ENV_PROXY=1)
// Needs the free test packs (reward "test"), which end on the date in game.rewards.
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

const config = readFileSync(new URL('../../src/online/config.ts', import.meta.url), 'utf8');
const url = process.env.EXPO_PUBLIC_SERVER_URL ?? config.match(/'(https:[^']+)'/)[1], key = process.env.EXPO_PUBLIC_SERVER_KEY ?? config.match(/'(sb_publishable_[^']+)'/)[1];
let n = 0;
const ok = (yes, what) => { if (!yes) throw new Error(`FAILED: ${what}`); n++; console.log('ok ', what); };
async function player(name) {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const call = async (does, args = {}) => { const { data, error } = await db.rpc(does, args); if (error) throw new Error(error.message); return data; };
  const refused = async (does, args, why) => { try { await call(does, args); } catch (e) { return ok(e.message.includes(why), `${name}: ${does} is refused (${e.message})`); } throw new Error(`FAILED: ${does} was allowed`); };
  const { error } = await db.auth.signInAnonymously();
  if (error) throw new Error(`sign-in: ${error.code ?? error.message}`);
  return { name, db, call, refused, account: await call('start_account', { p_name: name }) };
}
const id = () => crypto.randomUUID();
const done = [];
try {
  const nobody = createClient(url, key, { auth: { persistSession: false } });
  ok((await nobody.rpc('my_account')).error?.code === '42501', 'a visitor who is not signed in can do nothing');
  ok((await nobody.schema('game').from('cards').select('*')).error, 'and can not look at the tables');
  const [ann, bob] = await Promise.all([player('Ann'), player('Bob')]);
  done.push(ann, bob);
  ok(ann.account.friendCode.length === 8 && ann.account.packs.booster === 1, 'a new player has a friend code and a first booster');
  ok((await ann.db.schema('game').from('cards').select('*')).error, 'a signed-in player can not look at the tables either');
  for (const p of [ann, bob]) {
    const opened = await p.call('open_pack', { p_pack: 'booster', p_request: id() });
    ok(opened.packs[0].cards.length === 5, `${p.name} opens a booster: ${opened.packs[0].cards.map((c) => `${c.creature} ${c.rarity}`).join(', ')}`);
    ok((await p.call('claim_reward', { p_reward: 'test-box', p_ref: id() })).pack === 'box', `${p.name} gets a test box`);
    const box = await p.call('open_pack', { p_pack: 'box', p_request: id() });
    ok(box.packs.length === 10 && box.packs.some((k) => ['SSR', 'UR'].includes(k.best)), `${p.name}'s box: ten boosters, best cards ${box.packs.map((k) => k.best).join(' ')}`);
  }
  await ann.refused('open_pack', { p_pack: 'box', p_request: id() }, 'no_pack');
  ok((await ann.call('claim_reward', { p_reward: 'daily', p_ref: null })).pack === 'mini' && (await ann.call('claim_reward', { p_reward: 'daily', p_ref: null })).pack === null, 'one free pack a day');
  await ann.refused('start_trade', { p_friend: bob.account.id }, 'not_friends');
  ok(await ann.call('ask_friend', { p_code: bob.account.friendCode.toLowerCase() }) === 'asked', 'Ann asks Bob with his friend code');
  await bob.call('accept_friend', { p_player: ann.account.id });
  const pick = async (p, rarity) => (await p.call('my_cards')).find((c) => c.tradable && c.rarity === rarity).id;
  const [a, b, junk] = [await pick(ann, 'R'), await pick(bob, 'R'), await pick(bob, 'N')];
  let trade = await ann.call('start_trade', { p_friend: bob.account.id });
  await ann.call('offer_cards', { p_trade: trade.id, p_cards: [a] });
  trade = await bob.call('offer_cards', { p_trade: trade.id, p_cards: [junk] });
  await bob.refused('confirm_trade', { p_trade: trade.id, p_version: trade.version }, 'not_fair');
  await bob.refused('offer_cards', { p_trade: trade.id, p_cards: [a] }, 'card_not_tradable');
  trade = await bob.call('offer_cards', { p_trade: trade.id, p_cards: [b] });
  await ann.refused('confirm_trade', { p_trade: trade.id, p_version: trade.version - 1 }, 'offer_changed');
  ok((await ann.call('confirm_trade', { p_trade: trade.id, p_version: trade.version })).state === 'open', 'Ann confirms');
  ok((await bob.call('confirm_trade', { p_trade: trade.id, p_version: trade.version })).state === 'done', 'Bob confirms, and the trade is done');
  ok((await ann.call('my_cards')).some((c) => c.id === b) && (await bob.call('my_cards')).some((c) => c.id === a) && !(await ann.call('my_cards')).some((c) => c.id === a), 'each has the other one\'s card, and only that');
  await ann.call('put_save', { p_save: { name: 'Ann', coins: 777 } });
  const code = await ann.call('make_recovery_code'), had = (await ann.call('my_cards')).length;
  const phone = await player('New phone');
  done.push(phone);
  const moved = await phone.call('use_recovery_code', { p_code: code });
  ok(moved.id === ann.account.id && (await phone.call('my_cards')).length === had && (await phone.call('get_save')).coins === 777, `the recovery code brings Ann's ${had} cards and saved game to a new phone`);
  await ann.refused('my_cards', {}, 'no_account');
  done.splice(done.indexOf(ann), 1);
} finally {
  for (const p of done) await p.call('delete_my_account').then(() => console.log(`(${p.name}'s test account is deleted)`), (e) => console.log(`COULD NOT DELETE ${p.name}: ${e.message}`));
}
console.log(`${n} checks passed on ${url}`);
