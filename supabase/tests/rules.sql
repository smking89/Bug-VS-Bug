-- Plays through accounts, packs and trading as players would, and tries to cheat. Stops at the first surprise.
-- It makes its own players and everything is rolled back at the end.
\set ON_ERROR_STOP on
begin;
set local timezone = 'America/Los_Angeles';
alter default privileges grant execute on functions to public;
create temp table who (n text primary key, auth uuid, id uuid);
grant select on who to authenticated, anon;
create function pg_temp.be(p text) returns void language plpgsql as $$ declare u uuid; begin
  select auth into u from who where n = p;
  perform set_config('request.jwt.claim.sub', coalesce(u::text, ''), true), set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.ok(yes boolean, what text) returns void language plpgsql as $$ begin if yes is not true then raise exception 'FAILED: %', what; end if; raise notice 'ok  %', what; end $$;
create function pg_temp.fails(q text, want text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then perform pg_temp.ok(sqlerrm like want, format('%s is refused: %s', q, sqlerrm)); return; end;
  raise exception 'FAILED: % was allowed', q; end $$;
do $$ declare p text; u uuid; begin foreach p in array array['ann', 'bob', 'cat', 'eve'] loop
  insert into auth.users (id) values (gen_random_uuid()) returning id into u; insert into who values (p, u);
  perform pg_temp.be(p); perform public.start_account(p); update who set id = game.me() where n = p; end loop; end $$;
update game.settings set trade_wait_off_until = now() - interval '1 day', import_until = now() + interval '1 day';
update game.rewards set ends_at = now() + interval '1 day' where id like 'test%';

-- The doors: signed-out visitors can do nothing, players can't touch a table.
set local role anon;
select pg_temp.fails('select public.my_account()', 'permission denied%'), pg_temp.fails('select public.start_account()', 'permission denied%');
set local role authenticated;
select pg_temp.be('ann');
select pg_temp.fails('select * from game.cards', 'permission denied%'), pg_temp.fails('insert into game.packs_owned values (gen_random_uuid(), ''box'', 9)', 'permission denied%'),
  pg_temp.fails('select game.roll_rarity(''box'')', 'permission denied%');

-- Accounts.
select pg_temp.ok(jsonb_array_length(public.my_cards()) = 11 and public.my_cards() @? '$[*] ? (@.tradable == false)' and not public.my_cards() @? '$[*] ? (@.tradable == true)', 'starters are eleven cards that can not be traded');
select pg_temp.ok(public.start_account('again') ->> 'name' = 'ann' and jsonb_array_length(public.my_cards()) = 11, 'starting twice changes nothing');
select pg_temp.ok(public.set_my_name('  Zoë <b>7</b> is far too long a name ') = 'Zoë b7b is far', 'names are cleaned');
select pg_temp.ok(public.import_creatures(array['blade-mantis', 'spitter', 'made-up', 'dragon-emperor']) = 1, 'an old save brings only real creatures that are missing, and no hybrids');
select pg_temp.ok(public.import_creatures(array['steel-stag']) = 0, 'and only once');
select public.put_save('{"coins": 5}'); select pg_temp.ok(public.get_save() = '{"coins": 5}', 'the save comes back');
select pg_temp.fails('select public.put_save(''[1]'')', 'bad_save'), pg_temp.fails('select public.put_save(null)', 'bad_save');

-- Packs.
select pg_temp.ok(public.claim_reward('daily') ->> 'pack' = 'mini' and public.claim_reward('daily') ->> 'why' = 'already', 'one free pack a day');
select pg_temp.ok((select array_agg(public.claim_reward('win', 'b' || i) ->> 'pack') from generate_series(1, 5) i) = array['booster', 'booster', 'booster', null, null], 'three packs a day for wins');
select pg_temp.ok(public.claim_reward('win', 'b1') ->> 'why' = 'already', 'the same battle pays once');
select pg_temp.ok(public.claim_reward('campaign', 'level-1') ->> 'pack' = 'booster' and public.claim_reward('campaign', 'level-1') ->> 'pack' is null, 'a level pays once');
select pg_temp.fails('select public.claim_reward(''campaign'', ''level-99'')', 'no_reward'), pg_temp.fails('select public.claim_reward(''win'')', 'no_reward'), pg_temp.fails('select public.claim_reward(''gift'', ''x'')', 'no_reward');
select pg_temp.ok((public.my_account() -> 'packs') = '{"mini": 1, "booster": 5}', 'the packs are there');
select pg_temp.ok(jsonb_array_length(public.open_pack('mini', '00000000-0000-0000-0000-000000000001') #> '{packs,0,cards}') = 3, 'a mini pack has three cards');
select pg_temp.ok(public.open_pack('mini', '00000000-0000-0000-0000-000000000001') = public.open_pack('mini', '00000000-0000-0000-0000-000000000001') and jsonb_array_length(public.my_cards()) = 15, 'asking again gives the same cards');
select pg_temp.fails('select public.open_pack(''mini'', gen_random_uuid())', 'no_pack'), pg_temp.fails('select public.open_pack(''jumbo'', gen_random_uuid())', 'no_pack'), pg_temp.fails('select public.open_pack(''nope'', gen_random_uuid())', 'no_pack');

-- Friends.
reset role;
create temp table codes as select w.n, p.friend_code c from who w join game.players p on p.id = w.id; grant select on codes, who to authenticated;
set local role authenticated;
select pg_temp.fails('select public.ask_friend(''AAAA'')', 'wrong_friend_code'), pg_temp.fails(format('select public.ask_friend(%L)', (select c from codes where n = 'ann')), 'thats_you');
select pg_temp.ok(public.ask_friend((select lower(left(c, 4)) || ' ' || substr(c, 5) from codes where n = 'bob')) = 'asked', 'a friend code works in small letters with a space');
select pg_temp.fails(format('select public.accept_friend(%L)', (select id from who where n = 'bob')), 'no_request');
select pg_temp.fails(format('select public.start_trade(%L)', (select id from who where n = 'bob')), 'not_friends');
select pg_temp.be('bob');
select pg_temp.ok(public.my_friends() #>> '{0,state}' = 'asks' and (public.my_account() ->> 'requests')::int = 1, 'the other player sees the request');
select public.accept_friend((select id from who where n = 'ann'));
select pg_temp.ok(public.my_friends() #>> '{0,state}' = 'friend', 'and they are friends');

-- Trading. Cards with known rarities are put in by hand.
reset role;
create temp table t (k text primary key, id bigint); create temp table trade (id uuid);
with x as (insert into game.cards (owner, creature, finish, source, training, stage)
  select w.id, v.c, v.f, v.k, v.tr, v.s from (values ('ann', 'magma-beetle', 'normal', 'a-ssr', 9, 1), ('ann', 'spitter', 'normal', 'a-n', 0, 1), ('ann', 'steel-stag', 'normal', 'a-evolved', 0, 2),
    ('bob', 'blade-mantis', 'foil', 'b-ssr', 0, 1), ('bob', 'digger-cricket', 'normal', 'b-n', 0, 1), ('cat', 'steel-stag', 'normal', 'c-ssr', 0, 1)) v(n, c, f, k, tr, s) join who w on w.n = v.n returning source, id)
insert into t select * from x;
grant all on t, trade to authenticated;
set local role authenticated;
select pg_temp.be('ann');
insert into trade select (public.start_trade((select id from who where n = 'bob')) ->> 'id')::uuid;
create function pg_temp.c(variadic ks text[]) returns bigint[] language sql as $$ select coalesce(array_agg(id), '{}') from t where k = any (ks) $$;
create function pg_temp.offer(variadic ks text[]) returns jsonb language sql as $$ select public.offer_cards((select id from trade), pg_temp.c(variadic ks)) $$;
create function pg_temp.yes(v int) returns jsonb language sql as $$ select public.confirm_trade((select id from trade), v) $$;
select pg_temp.fails('select pg_temp.yes(1)', '%wait%');
reset role; update game.players set created_at = now() - interval '8 days' where id in (select id from who where n <> 'cat'); set local role authenticated;
select pg_temp.fails('select pg_temp.yes(1)', 'not_fair');
select pg_temp.fails('select pg_temp.offer(''b-ssr'')', 'card_not_tradable'), pg_temp.fails('select pg_temp.offer(''a-evolved'')', 'card_not_tradable');
select pg_temp.fails(format('select public.offer_cards(%L, array[%s])', (select id from trade), public.my_cards() #>> '{0,id}'), 'card_not_tradable');
select pg_temp.ok((pg_temp.offer('a-ssr') ->> 'version')::int = 2, 'Ann offers her SSR');
select pg_temp.ok(jsonb_array_length(public.friend_cards((select id from who where n = 'bob'))) = 2, 'friends see what they could ask for');
select pg_temp.be('eve');
select pg_temp.fails(format('select public.friend_cards(%L)', (select id from who where n = 'ann')), 'not_friends');
select pg_temp.fails('select public.see_trade((select id from trade))', 'no_trade'), pg_temp.fails('select pg_temp.offer(''x'')', 'no_trade'), pg_temp.fails('select pg_temp.yes(2)', 'no_trade');
select pg_temp.be('bob');
select pg_temp.offer('b-n'); select pg_temp.fails('select pg_temp.yes(3)', 'not_fair');
select pg_temp.offer('b-ssr', 'b-n'); select pg_temp.fails('select pg_temp.yes(4)', 'not_fair');
select pg_temp.offer('b-ssr');
select pg_temp.ok(pg_temp.yes(5) ->> 'state' = 'open' and (pg_temp.yes(5) ->> 'state') = 'open', 'one player saying yes twice is not a trade');
select pg_temp.be('ann');
select pg_temp.offer('a-ssr', 'a-n'); select pg_temp.fails('select pg_temp.yes(5)', 'offer_changed');
select pg_temp.ok(not (pg_temp.offer('a-ssr') ->> 'theirYes')::boolean, 'changing a card takes every yes back');
select pg_temp.ok(pg_temp.yes(7) ->> 'state' = 'open', 'Ann says yes');
select pg_temp.be('bob');
select pg_temp.ok(pg_temp.yes(7) ->> 'state' = 'done', 'Bob says yes and the trade is done');
select pg_temp.ok(pg_temp.yes(7) #>> '{theirs,0,creature}' = 'magma-beetle', 'saying yes again shows the finished trade');
select pg_temp.fails('select pg_temp.offer(''b-n'')', 'trade_over');
reset role;
select pg_temp.ok((select owner = (select id from who where n = 'bob') and training = 0 from game.cards where id = (pg_temp.c('a-ssr'))[1]), 'the card belongs to Bob and starts untrained');
select pg_temp.ok((select owner = (select id from who where n = 'ann') and finish = 'foil' from game.cards where id = (pg_temp.c('b-ssr'))[1]), 'and the foil to Ann');
select pg_temp.ok(game.trades_left((select id from who where n = 'ann')) = 2, 'one of three trades is used');
update game.settings set trades_a_day = 1;
set local role authenticated;
select pg_temp.be('ann'); truncate trade; 
insert into trade select (public.start_trade((select id from who where n = 'bob')) ->> 'id')::uuid;
select pg_temp.offer('a-n'); select pg_temp.be('bob'); select pg_temp.offer('b-n'); select pg_temp.fails('select pg_temp.yes(3)', '%enough_trades');
reset role; update game.settings set trades_a_day = 3; set local role authenticated;
select pg_temp.ok(pg_temp.yes(3) ->> 'state' = 'open', 'Bob agrees to a second trade');
-- A card that changes hands in between.
reset role; update game.cards set owner = (select id from who where n = 'eve') where id = (pg_temp.c('b-n'))[1]; set local role authenticated;
select pg_temp.be('ann'); select pg_temp.fails('select pg_temp.yes(3)', 'card_gone');
select public.remove_friend((select id from who where n = 'bob'));
select pg_temp.ok(public.see_trade((select id from trade)) ->> 'state' = 'cancelled' and public.my_friends() = '[]', 'ending a friendship ends the trade');

-- Gifts: only the owner gives, and the owner is marked on the server alone.
select pg_temp.be('eve');
select pg_temp.fails('select public.find_players(''ann'')', 'not_owner'), pg_temp.fails('select public.give((select id from who where n = ''eve''), ''pack'', ''box'', 5)', 'not_owner'),
  pg_temp.fails('select public.gifts_given()', 'not_owner'), pg_temp.fails('update game.players set owner = true', 'permission denied%');
select pg_temp.ok(public.my_account() ->> 'owner' = 'false' and public.my_gifts() = '[]', 'a player is no owner and has no gifts');
reset role; update game.players set owner = true where id = (select id from who where n = 'eve'); set local role authenticated;
select pg_temp.be('bob');
create temp table before as select public.my_account() ->> 'friendCode' code, public.my_account() -> 'packs' packs, jsonb_array_length(public.my_cards()) cards; grant select on before to authenticated;
select pg_temp.be('eve');
select pg_temp.ok(public.find_players((select lower(code) from before)) -> 0 ->> 'id' = (select id::text from who where n = 'bob'), 'the owner finds a player by friend code');
select pg_temp.ok(jsonb_array_length(public.find_players('BO')) = 1 and public.find_players('%') = '[]' and public.find_players('') = '[]', 'or by the start of a name');
select pg_temp.fails('select public.give((select id from who where n = ''bob''), ''pack'', ''nope'', 1)', 'no_pack'), pg_temp.fails('select public.give((select id from who where n = ''bob''), ''pack'', ''box'', 101)', 'too_much'),
  pg_temp.fails('select public.give((select id from who where n = ''bob''), ''card'', ''gold'', 1, ''glass'')', 'bad_finish'), pg_temp.fails('select public.give((select id from who where n = ''bob''), ''coins'', null, 0)', 'bad_amount'),
  pg_temp.fails('select public.give(gen_random_uuid(), ''coins'', null, 5)', 'no_player'), pg_temp.fails('select public.give((select id from who where n = ''bob''), ''gems'', null, 5)', 'bad_kind');
select public.give((select id from who where n = 'bob'), 'pack', 'box', 2, null, 'Thanks for testing'), public.give((select id from who where n = 'bob'), 'card', 'gold', 2, 'foil'), public.give((select id from who where n = 'bob'), 'coins', null, 500);
select pg_temp.ok(jsonb_array_length(public.gifts_given()) = 3 and public.gifts_given() -> 0 ->> 'kind' = 'coins', 'every gift is written down');
select pg_temp.be('bob');
select pg_temp.ok((public.my_account() -> 'packs' ->> 'box')::int = coalesce((select (packs ->> 'box')::int from before), 0) + 2 and jsonb_array_length(public.my_cards()) = (select cards from before) + 2
  and public.my_cards() @? '$[*] ? (@.creature == "gold" && @.finish == "foil" && @.tradable == true)' and public.my_account() ->> 'gifts' = '3', 'packs and cards arrive at once');
select pg_temp.ok(jsonb_array_length(public.my_gifts()) = 3 and public.my_gifts() -> 0 ->> 'note' = 'Thanks for testing' and public.my_gifts() -> 2 ->> 'amount' = '500', 'the player sees the gifts');
create temp table gave as select array(select (j ->> 'id')::bigint from jsonb_array_elements(public.my_gifts()) j) ids; grant select on gave to authenticated;
select pg_temp.be('ann'); select pg_temp.ok(public.took_gifts((select ids from gave)) = 0, 'nobody takes another player''s gift');
select pg_temp.be('bob');
select pg_temp.ok(public.took_gifts(array(select (j ->> 'id')::bigint from jsonb_array_elements(public.my_gifts()) j)) = 3 and public.my_gifts() = '[]' and public.took_gifts(array[1, 2, 3]::bigint[]) = 0, 'and each gift is taken once');
-- The gate: players reach neither side of it, the store can't write, and only a good ticket is honored, once.
select pg_temp.be('bob');
select pg_temp.fails('select game.sign_ticket(game.me(), ''pack'', ''box'', 9, null, ''x'')', 'permission denied%'), pg_temp.fails('select game.redeem(''x.y'')', 'permission denied%'),
  pg_temp.fails('select game.ticket_key()', 'permission denied%'), pg_temp.fails('select public.quarantined()', 'not_owner');
select pg_temp.ok(public.my_items() = '[]', 'a player starts with no items');
reset role;
select pg_temp.ok((select count(*) from game.grants) = 3 and (select count(*) from game.quarantine) = 0, 'the three gifts went through the gate');
grant select on who to rk_store, rk_inventory;
set local role rk_store;
select pg_temp.fails('insert into game.cards (owner, creature, source) select id, ''gold'', ''x'' from who where n = ''bob'' ', 'permission denied%'), pg_temp.fails('select game.redeem(''x.y'')', 'permission denied%'),
  pg_temp.fails('select * from game.players', 'permission denied%');
set local role rk_inventory;
select pg_temp.fails('select game.sign_ticket(gen_random_uuid(), ''pack'', ''box'', 1, null, ''x'')', 'permission denied%'), pg_temp.fails('delete from game.grants', 'permission denied%'), pg_temp.fails('select * from game.saves', 'permission denied%');
reset role;
insert into game.items values ('skin', 'glass-gold', 'Glass Gold');
create temp table tk as select
  game.sign_ticket((select id from who where n = 'bob'), 'item:skin', 'glass-gold', 1, null, 'shop', '00000000-0000-4000-8000-000000000001') good,
  game.sign_ticket((select id from who where n = 'bob'), 'pack', 'box', 50, null, 'shop', '00000000-0000-4000-8000-000000000001') same_number,
  game.sign_ticket((select id from who where n = 'bob'), 'pack', 'box', 5, null, 'shop', gen_random_uuid(), -5) old,
  game.sign_ticket((select id from who where n = 'bob'), 'pack', 'box', 5, null, 'shop', gen_random_uuid(), 5000) long,
  game.sign_ticket((select id from who where n = 'bob'), 'item:skin', 'made-up', 1, null, 'shop') unknown,
  game.sign_ticket(gen_random_uuid(), 'pack', 'box', 1, null, 'shop') nobody,
  game.sign_ticket((select id from who where n = 'bob'), 'pack', 'box', 5, null, 'shop') tampered;
-- Someone changes 5 boxes into 50 and keeps the signature; someone signs with a key of their own.
update tk set tampered = translate(encode(convert_to(replace(convert_from(decode(split_part(tampered, '.', 1), 'base64'), 'utf8'), '"amount": 5', '"amount": 50'), 'utf8'), 'base64'), E'\n', '') || '.' || split_part(tampered, '.', 2);
select pg_temp.ok(convert_from(decode(split_part(tampered, '.', 1), 'base64'), 'utf8') like '%"amount": 50%', 'a ticket is changed for the test') from tk;
create temp table boxes as select count from game.packs_owned where player = (select id from who where n = 'bob') and pack = 'box';
select pg_temp.ok(game.redeem(old) = '{"ok": false}' and game.redeem(long) = '{"ok": false}' and game.redeem('rubbish') = '{"ok": false}' and game.redeem(null) = '{"ok": false}' and game.redeem('a.b.c') = '{"ok": false}', 'tried: check 1') from tk;
select pg_temp.ok((select count(*) from game.quarantine where layer = 1) = 5, 'check 1 stops tickets that are expired, live too long or are no tickets') from tk;
select pg_temp.ok(game.redeem(tampered) = '{"ok": false}' and game.redeem(split_part(good, '.', 1) || '.' || encode(extensions.hmac(split_part(good, '.', 1), 'my own key', 'sha256'), 'hex')) = '{"ok": false}', 'tried: check 2') from tk;
select pg_temp.ok((select count(*) from game.quarantine where layer = 2 and reason = 'signature') = 2, 'check 2 stops a changed ticket and a ticket signed with another key') from tk;
select pg_temp.ok(game.redeem(unknown) = '{"ok": false}' and game.redeem(nobody) = '{"ok": false}', 'tried: check 3') from tk;
select pg_temp.ok((select count(*) from game.quarantine where layer = 3) = 2, 'check 3 stops things and players that do not exist') from tk;
select pg_temp.ok(game.redeem(good) ->> 'ok' = 'true' and game.redeem(good) ->> 'again' = 'true', 'tried: good') from tk;
select pg_temp.ok((select count(*) from game.owned_items) = 1, 'a good ticket is honored, and sent again it gives the same answer and nothing more') from tk;
select pg_temp.ok(game.redeem(same_number) = '{"ok": false}', 'tried: replay') from tk;
select pg_temp.ok((select reason from game.quarantine order by id desc limit 1) = 'replayed'
  and (select count from game.packs_owned where player = (select id from who where n = 'bob') and pack = 'box') = (select count from boxes), 'a used number on another ticket is stopped, and nothing in quarantine changed what Bob owns') from tk;
set local role authenticated;
select pg_temp.be('bob'); select pg_temp.ok(public.my_items() -> 0 ->> 'name' = 'Glass Gold', 'the item is Bob''s');
select pg_temp.be('eve'); select pg_temp.ok(jsonb_array_length(public.quarantined()) = 10 and public.quarantined() -> 0 ->> 'reason' = 'replayed', 'the owner sees what was stopped');
reset role; update game.players set owner = false; set local role authenticated;

-- A new phone.
select pg_temp.be('bob');
create temp table rc as select public.make_recovery_code() c, public.my_account() ->> 'id' id, public.my_cards() cards; grant select on rc to authenticated;
select pg_temp.ok((select c ~ '^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$' from rc), 'a recovery code is four groups of four');
select pg_temp.be('cat');
select pg_temp.fails('select public.use_recovery_code(''ABCD'')', 'wrong_code'), pg_temp.fails('select public.use_recovery_code(null)', 'wrong_code');
select pg_temp.ok(public.use_recovery_code((select lower(c) from rc)) ->> 'id' = (select id from rc), 'the code brings the account to the new phone');
select pg_temp.ok(public.my_cards() = (select cards from rc), 'with every card');
select pg_temp.fails(format('select public.use_recovery_code(%L)', (select c from rc)), 'wrong_code');
select pg_temp.be('bob'); select pg_temp.fails('select public.my_cards()', 'no_account');
select pg_temp.be('cat'); select public.delete_my_account();
reset role;
select pg_temp.ok(not exists (select 1 from game.players where id = (select id::uuid from rc)) and not exists (select 1 from game.cards where owner = (select id::uuid from rc)), 'deleting an account takes everything of it');

-- Odds: the numbers that are promised are the numbers that come out.
create temp table rolled as select s.slot, game.roll_slot(s.slot) r from (select distinct slot from game.slot_odds) s, generate_series(1, 20000);
select pg_temp.ok(bool_and(abs(o.percent * 100 / whole - coalesce(got, 0)) < 1.2), 'every place in a pack rolls its own odds: ' || string_agg(format('%s %s %s%%', o.slot, o.rarity, round(coalesce(got, 0), 1)), ', ' order by o.slot, o.percent desc))
  from (select *, sum(percent) over (partition by slot) whole from game.slot_odds) o left join (select slot, r, count(*) / 200.0 got from rolled group by 1, 2) g on g.slot = o.slot and g.r = o.rarity;
select pg_temp.ok(count(distinct c) = (select count(*) from game.creatures where in_packs and rarity = 'N'), 'every N creature can come out') from (select game.roll_creature('N', '{}') c from generate_series(1, 1000)) q;
select pg_temp.ok(bool_and(game.roll_creature('UR', u.most) = u.last) and bool_and(game.roll_creature('UR', u.every) is not null), 'no creature twice while there are others') from generate_series(1, 50), (select array_agg(id order by id) every, (array_agg(id order by id))[2:] most, min(id) last from game.creatures where in_packs and rarity = 'UR') u;
select pg_temp.ok(bool_and(game.roll_finish('gold') in ('foil', 'full')) and bool_or(game.roll_finish('spitter') = 'glass'), 'glass only for creatures that have a glass card') from generate_series(1, 300);
insert into game.packs_owned select id, p, 400 from who, unnest(array['mini', 'jumbo', 'box', 'booster']) p where n = 'eve' on conflict (player, pack) do update set count = 400;
select pg_temp.be('eve');
create temp table opened as select p.id pack, g n, public.open_pack(p.id, gen_random_uuid()) o from (values ('mini', 40), ('jumbo', 40), ('box', 30), ('booster', 300)) p(id, many), generate_series(1, p.many) g;
create temp table pk as select pack, n, x.i, x.v -> 'cards' c, (x.v ->> 'god')::boolean god, x.v ->> 'best' best from opened, jsonb_array_elements(o -> 'packs') with ordinality x(v, i);
select pg_temp.ok(bool_and(jsonb_array_length(c) = 3 and c @? '$[*] ? (@.rarity != "N")'), 'every mini pack has an R or better') from pk where pack = 'mini';
select pg_temp.ok(bool_and(jsonb_array_length(c) = 10 and c @? '$[*] ? (@.rarity == "SR" || @.rarity == "SSR" || @.rarity == "UR")'), 'every jumbo pack has an SR or better') from pk where pack = 'jumbo';
select pg_temp.ok(bool_and(many = 50 and ssr and special), 'every box is ten boosters with an SSR or better and a special card')
  from (select n, sum(jsonb_array_length(c)) many, bool_or(best in ('SSR', 'UR')) ssr, bool_or(c @? '$[*] ? (@.finish != "normal")') special from pk where pack = 'box' group by n) q;
select pg_temp.ok(bool_and(jsonb_array_length(c) = 5 and (god or (c #>> '{0,rarity}' = 'N' and c #>> '{2,rarity}' = 'N' and c #>> '{3,rarity}' <> 'N'))), 'a booster is three N and two better cards') from pk where pack in ('booster', 'box');
select pg_temp.ok(bool_and((select count(distinct x ->> 'creature') from jsonb_array_elements(c) x) = jsonb_array_length(c)), 'no creature twice in a pack') from pk where pack <> 'jumbo';
select pg_temp.ok(bool_and(c #>> '{-1,rarity}' = best and (select bool_and(game.rank(x ->> 'rarity') <= game.rank(best)) from jsonb_array_elements(c) x)), 'the rarest card comes last') from pk;
select pg_temp.ok(max(run) <= 29, 'never more than 29 boosters in a row without an SSR or better: longest ' || max(run))
  from (select count(*) run from (select *, count(*) filter (where best in ('SSR', 'UR')) over (order by n) g from pk where pack = 'booster') q where best not in ('SSR', 'UR') group by g) r;
select pg_temp.ok((public.my_account() ->> 'luckIn')::int between 1 and 30, 'the player sees how far the next sure SSR is');
select pg_temp.ok((select count(*) from game.cards where owner = game.me() and source = 'pack') = (select sum(jsonb_array_length(c)) from pk), 'every card shown is a card owned');
reset role;
update game.packs set god_percent = 100 where id = 'booster'; set local role authenticated;
select pg_temp.ok((o #>> '{packs,0,god}')::boolean and not o #> '{packs,0,cards}' @? '$[*] ? (@.rarity != "SSR" && @.rarity != "UR")', 'a God pack is all SSR and UR') from (select public.open_pack('booster', gen_random_uuid()) o) q;
rollback;
