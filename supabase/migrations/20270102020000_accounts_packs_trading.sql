-- Rumble Kingdom's server: accounts, packs the server opens, friends and card trading.
-- Every table is in the schema "game", which the web API does not show. The app can only call the
-- functions in "public" at the end of each part, and each of those works out who is calling by itself.

create schema if not exists game;
revoke all on schema game from public, anon, authenticated;
-- Supabase lets everybody run new functions in "public" unless told otherwise.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------- numbers that can be changed at any time

create table game.settings (
  only_row boolean primary key default true check (only_row),
  /* A new account waits this long before it can trade. */
  trade_wait interval not null default '7 days',
  /* Until this moment nobody waits, so that trading can be tried out. Afterwards the wait is back by itself. */
  trade_wait_off_until timestamptz not null default '2027-02-15',
  trades_a_day int not null default 3,
  cards_a_side int not null default 5,
  /* True: foil only for foil, and special art only for special art. */
  same_finish boolean not null default false,
  /* Until this moment a save from before accounts turns its creatures into cards that can't be traded. */
  import_until timestamptz not null default '2027-03-01',
  friends_most int not null default 100,
  starter_cards text[] not null
);

create table game.creatures (
  id text primary key,
  kind text not null check (kind in ('bug', 'reptile', 'guardian', 'hybrid')),
  name text not null,
  rarity text not null check (rarity in ('N', 'R', 'SR', 'SSR', 'UR')),
  in_packs boolean not null default false
);

create table game.packs (
  id text primary key,
  name text not null,
  cards int not null check (cards between 1 and 20),
  /* A box is several packs opened at once. */
  times int not null default 1 check (times between 1 and 10),
  /* At least one card in the whole pack or box is this rare, and at least one has this finish. */
  least_rarity text check (least_rarity in ('N', 'R', 'SR', 'SSR', 'UR')),
  least_finish text check (least_finish in ('foil', 'art')),
  place int not null default 0
);
create table game.rarity_odds (
  pack text not null references game.packs on delete cascade,
  rarity text not null check (rarity in ('N', 'R', 'SR', 'SSR', 'UR')),
  percent numeric not null check (percent > 0),
  primary key (pack, rarity)
);
create table game.finish_odds (
  pack text not null references game.packs on delete cascade,
  finish text not null check (finish in ('normal', 'foil', 'art')),
  percent numeric not null check (percent > 0),
  primary key (pack, finish)
);
/* What earns a pack. Battles run on the player's device and could be faked, so everything has a limit here. */
create table game.rewards (
  id text primary key,
  pack text not null references game.packs,
  a_day int,
  /* What can be claimed, once each. Empty: the app names the battle, so that asking twice pays once. */
  refs text[],
  /* "day": once for each day, by the server's clock. */
  every text check (every in ('day')),
  ends_at timestamptz
);

-- ---------------------------------------------------------------- players and what they own

create table game.players (
  id uuid primary key default gen_random_uuid(),
  auth_user uuid not null unique references auth.users on delete cascade,
  name text not null default '',
  friend_code text not null unique,
  recovery_hash text unique,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  imported boolean not null default false
);
create table game.saves (
  player uuid primary key references game.players on delete cascade,
  save jsonb not null,
  saved_at timestamptz not null default now()
);
create table game.cards (
  id bigint generated always as identity primary key,
  owner uuid not null references game.players on delete cascade,
  creature text not null references game.creatures,
  finish text not null default 'normal' check (finish in ('normal', 'foil', 'art')),
  stage int not null default 1 check (stage between 1 and 3),
  training int not null default 0 check (training >= 0),
  tradable boolean not null default true,
  source text not null,
  got_at timestamptz not null default now()
);
create index on game.cards (owner);
create index on game.cards (creature);
create table game.packs_owned (
  player uuid not null references game.players on delete cascade,
  pack text not null references game.packs,
  count int not null check (count >= 0),
  primary key (player, pack)
);
create index on game.packs_owned (pack);
create table game.claims (
  player uuid not null references game.players on delete cascade,
  reward text not null references game.rewards,
  ref text not null,
  at timestamptz not null default now(),
  primary key (player, reward, ref)
);
create index on game.claims (reward);
/* What came out of each pack. Asking again with the same request gives the same cards, never new ones. */
create table game.openings (
  player uuid not null references game.players on delete cascade,
  request uuid not null,
  pack text not null,
  cards jsonb not null,
  at timestamptz not null default now(),
  primary key (player, request)
);

-- ---------------------------------------------------------------- friends and trades

create table game.friends (
  /* One row for two people: a is always the smaller id. */
  a uuid not null references game.players on delete cascade,
  b uuid not null references game.players on delete cascade,
  asked_by uuid not null,
  accepted boolean not null default false,
  at timestamptz not null default now(),
  primary key (a, b),
  check (a < b and asked_by in (a, b))
);
create index on game.friends (b);
create table game.trades (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references game.players on delete cascade,
  b uuid not null references game.players on delete cascade,
  asked_by uuid not null,
  a_cards bigint[] not null default '{}',
  b_cards bigint[] not null default '{}',
  /* Goes up with every change. A yes only counts for the version it was given to. */
  version int not null default 1,
  a_yes boolean not null default false,
  b_yes boolean not null default false,
  state text not null default 'open' check (state in ('open', 'done', 'cancelled')),
  /* The cards as they were when the trade was made. */
  record jsonb,
  created_at timestamptz not null default now(),
  changed_at timestamptz not null default now(),
  check (a < b and asked_by in (a, b))
);
create unique index one_open_trade on game.trades (a, b) where state = 'open';
create index on game.trades (a, changed_at);
create index on game.trades (b, changed_at);

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'game' loop
    execute format('alter table game.%I enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- helpers, not reachable from the app

create function game.rank(r text) returns int language sql immutable set search_path = '' as
$$ select array_position(array['N', 'R', 'SR', 'SSR', 'UR'], r) $$;

/* From 0 up to, but not including, 1. From the system's secure source, so that nobody can work out the next card. */
create function game.dice() returns numeric language sql volatile set search_path = '' as
$$ select (('x' || encode(extensions.gen_random_bytes(6), 'hex'))::bit(48)::bigint)::numeric / 281474976710656 $$;

/* Letters and digits that can't be mistaken for each other. */
create function game.code(n int) returns text language sql volatile set search_path = '' as
$$ select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(game.dice() * 31)::int, 1), '') from generate_series(1, n) $$;

create function game.me() returns uuid language plpgsql stable set search_path = '' as $$
declare found uuid;
begin
  select id into found from game.players where auth_user = (select auth.uid());
  if found is null then raise exception 'no_account'; end if;
  return found;
end $$;

create function game.clean_name(raw text) returns text language sql immutable set search_path = '' as
$$ select left(btrim(regexp_replace(regexp_replace(coalesce(raw, ''), '[^[:alnum:] ._-]', '', 'g'), '\s+', ' ', 'g')), 14) $$;

create function game.card_json(c game.cards) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'creature', c.creature, 'rarity', k.rarity, 'finish', c.finish, 'stage', c.stage,
    'training', c.training, 'tradable', c.tradable and c.stage = 1)
  from game.creatures k where k.id = c.creature $$;

create function game.waits_until(p game.players) returns timestamptz language sql stable set search_path = '' as $$
  select case when now() < s.trade_wait_off_until or p.created_at + s.trade_wait <= now() then null else p.created_at + s.trade_wait end from game.settings s $$;

create function game.trades_left(p uuid) returns int language sql stable set search_path = '' as $$
  select greatest(0, s.trades_a_day - (select count(*)::int from game.trades where state = 'done' and p in (a, b) and changed_at > now() - interval '1 day')) from game.settings s $$;

create function game.are_friends(x uuid, y uuid) returns boolean language sql stable set search_path = '' as
$$ select exists (select 1 from game.friends where a = least(x, y) and b = greatest(x, y) and accepted) $$;

-- ---------------------------------------------------------------- accounts

create function public.start_account(p_name text default '') returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); mine uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  insert into game.players (auth_user, name, friend_code) values (uid, game.clean_name(p_name), game.code(8))
    on conflict (auth_user) do nothing returning id into mine;
  if mine is not null then
    insert into game.cards (owner, creature, tradable, source)
      select mine, c, false, 'starter' from game.settings, unnest(starter_cards) c;
    insert into game.packs_owned (player, pack, count) select mine, 'booster', 1;
  end if;
  return public.my_account();
end $$;

create function public.my_account() returns jsonb language plpgsql security definer set search_path = '' as $$
declare p game.players;
begin
  update game.players set seen_at = now() where id = game.me() returning * into p;
  return jsonb_build_object(
    'id', p.id, 'name', p.name, 'friendCode', p.friend_code, 'hasRecoveryCode', p.recovery_hash is not null, 'imported', p.imported,
    'savedAt', (select saved_at from game.saves where player = p.id),
    'packs', (select coalesce(jsonb_object_agg(pack, count), '{}') from game.packs_owned where player = p.id and count > 0),
    'dailyReady', not exists (select 1 from game.claims where player = p.id and reward = 'daily' and ref = (now() at time zone 'utc')::date::text),
    'tradesFrom', game.waits_until(p), 'tradesLeft', game.trades_left(p.id),
    'requests', (select count(*) from game.friends where p.id in (a, b) and not accepted and asked_by <> p.id),
    'trades', (select count(*) from game.trades where p.id in (a, b) and state = 'open' and changed_at > now() - interval '1 day'));
end $$;

create function public.set_my_name(p_name text) returns text language plpgsql security definer set search_path = '' as $$
declare n text := game.clean_name(p_name);
begin
  if length(n) < 2 then raise exception 'bad_name'; end if;
  update game.players set name = n where id = game.me();
  return n;
end $$;

/* A copy of the device's save. It is the player's own word, so nothing that can be traded is ever taken from it. */
create function public.put_save(p_save jsonb) returns timestamptz language plpgsql security definer set search_path = '' as $$
declare mine uuid := game.me(); t timestamptz;
begin
  if jsonb_typeof(p_save) is distinct from 'object' or length(p_save::text) > 100000 then raise exception 'bad_save'; end if;
  insert into game.saves (player, save) values (mine, p_save)
    on conflict (player) do update set save = excluded.save, saved_at = now() returning saved_at into t;
  return t;
end $$;
create function public.get_save() returns jsonb language sql stable security definer set search_path = '' as
$$ select save from game.saves where player = game.me() $$;

/* Once for each player, and only for a while: creatures used before accounts existed become cards that can't be traded. */
create function public.import_creatures(p_creatures text[]) returns int language plpgsql security definer set search_path = '' as $$
declare mine uuid := game.me(); n int;
begin
  update game.players set imported = true where id = mine and not imported;
  if not found then return 0; end if;
  if now() > (select import_until from game.settings) then return 0; end if;
  insert into game.cards (owner, creature, tradable, source)
    select mine, k.id, false, 'import' from game.creatures k
    where k.id = any (p_creatures[1:200]) and k.kind <> 'hybrid'
      and not exists (select 1 from game.cards c where c.owner = mine and c.creature = k.id);
  get diagnostics n = row_count;
  return n;
end $$;

create function public.my_cards() returns jsonb language sql stable security definer set search_path = '' as
$$ select coalesce(jsonb_agg(game.card_json(c) order by c.id), '[]') from game.cards c where c.owner = game.me() $$;

/* Shown once. Only its fingerprint is kept, and making a new one ends the old one. */
create function public.make_recovery_code() returns text language plpgsql security definer set search_path = '' as $$
declare c text := game.code(16);
begin
  update game.players set recovery_hash = encode(extensions.digest(c, 'sha256'), 'hex') where id = game.me();
  return regexp_replace(c, '(.{4})(?!$)', '\1-', 'g');
end $$;

/* Moves an account to this device. The account this device had until now, and the old device's sign-in, end. */
create function public.use_recovery_code(p_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); old game.players; was uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  select * into old from game.players
    where recovery_hash = encode(extensions.digest(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex') for update;
  if old.id is null then raise exception 'wrong_code'; end if;
  if old.auth_user = uid then return public.my_account(); end if;
  was := old.auth_user;
  delete from game.players where auth_user = uid;
  update game.players set auth_user = uid, recovery_hash = null where id = old.id;
  delete from auth.users where id = was;
  return public.my_account();
end $$;

/* Apple and Google both require that players can delete their account from inside the game. */
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------------------------------------------------------------- packs

create function public.pack_list() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'cards', p.cards, 'times', p.times, 'leastRarity', p.least_rarity, 'leastFinish', p.least_finish,
    'rarity', (select jsonb_object_agg(rarity, percent) from game.rarity_odds where pack = p.id),
    'finish', (select jsonb_object_agg(finish, percent) from game.finish_odds where pack = p.id)) order by p.place) from game.packs p $$;

create function public.claim_reward(p_reward text, p_ref text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare mine uuid := game.me(); r game.rewards; what text := p_ref;
begin
  select * into r from game.rewards where id = p_reward and (ends_at is null or now() < ends_at);
  if r.id is null then raise exception 'no_reward'; end if;
  if r.every = 'day' then what := (now() at time zone 'utc')::date::text; end if;
  if what is null or length(what) not between 1 and 64 or (r.refs is not null and not what = any (r.refs)) then raise exception 'no_reward'; end if;
  -- One at a time for each player, so that two requests at once can't both fit under the limit.
  perform 1 from game.players where id = mine for update;
  if exists (select 1 from game.claims where player = mine and reward = r.id and ref = what) then return jsonb_build_object('pack', null, 'why', 'already'); end if;
  if r.a_day is not null and (select count(*) from game.claims where player = mine and reward = r.id and at >= date_trunc('day', now(), 'UTC')) >= r.a_day then
    return jsonb_build_object('pack', null, 'why', 'enough_today');
  end if;
  insert into game.claims (player, reward, ref) values (mine, r.id, what);
  insert into game.packs_owned (player, pack, count) values (mine, r.pack, 1)
    on conflict (player, pack) do update set count = game.packs_owned.count + 1;
  return jsonb_build_object('pack', r.pack);
end $$;

create function game.roll_rarity(p_pack text, p_least int default 1) returns text language sql volatile set search_path = '' as $$
  with odds as (select rarity, sum(percent) over (order by game.rank(rarity)) up_to, sum(percent) over () whole
                from game.rarity_odds where pack = p_pack and game.rank(rarity) >= p_least),
       d as materialized (select game.dice() v)
  select rarity from odds, d where d.v * whole < up_to order by up_to limit 1 $$;
create function game.roll_finish(p_pack text) returns text language sql volatile set search_path = '' as $$
  with odds as (select finish, sum(percent) over (order by finish) up_to, sum(percent) over () whole from game.finish_odds where pack = p_pack),
       d as materialized (select game.dice() v)
  select finish from odds, d where d.v * whole < up_to order by up_to limit 1 $$;
create function game.roll_creature(p_rarity text) returns text language sql volatile set search_path = '' as $$
  with pool as (select id, row_number() over (order by id) - 1 n, count(*) over () many from game.creatures where in_packs and rarity = p_rarity),
       d as materialized (select game.dice() v)
  select id from pool, d where n = floor(d.v * many) $$;

create function public.open_pack(p_pack text, p_request uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  mine uuid := game.me(); p game.packs; before jsonb; total int; i int;
  rarities text[] := '{}'; finishes text[] := '{}'; got text; c game.cards; fresh boolean; result jsonb := '[]';
begin
  if p_request is null then raise exception 'bad_request'; end if;
  perform 1 from game.players where id = mine for update;
  select cards into before from game.openings where player = mine and request = p_request;
  if before is not null then return before; end if;
  select * into p from game.packs where id = p_pack;
  update game.packs_owned set count = count - 1 where player = mine and pack = p_pack and count > 0;
  if p.id is null or not found then raise exception 'no_pack'; end if;
  total := p.cards * p.times;
  for i in 1 .. total loop
    rarities := rarities || game.roll_rarity(p.id);
    finishes := finishes || game.roll_finish(p.id);
  end loop;
  -- The promise of each pack, kept with its last card.
  if p.least_rarity is not null and (select max(game.rank(r)) from unnest(rarities) r) < game.rank(p.least_rarity) then
    rarities[total] := game.roll_rarity(p.id, game.rank(p.least_rarity));
  end if;
  if p.least_finish is not null and not (p.least_finish = any (finishes)) then finishes[total] := p.least_finish; end if;
  for i in 1 .. total loop
    got := game.roll_creature(rarities[i]);
    if got is null then raise exception 'pack_is_empty'; end if;
    fresh := not exists (select 1 from game.cards x where x.owner = mine and x.creature = got);
    insert into game.cards (owner, creature, finish, source) values (mine, got, finishes[i], 'pack') returning * into c;
    result := result || (game.card_json(c) || jsonb_build_object('fresh', fresh));
  end loop;
  insert into game.openings (player, request, pack, cards) values (mine, p_request, p.id, result);
  return result;
end $$;

-- ---------------------------------------------------------------- friends

create function public.ask_friend(p_code text) returns text language plpgsql security definer set search_path = '' as $$
declare mine uuid := game.me(); other uuid; f game.friends; most int := (select friends_most from game.settings);
begin
  select id into other from game.players where friend_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if other is null then raise exception 'wrong_friend_code'; end if;
  if other = mine then raise exception 'thats_you'; end if;
  if (select count(*) from game.friends where mine in (a, b)) >= most or (select count(*) from game.friends where other in (a, b)) >= most then raise exception 'too_many_friends'; end if;
  insert into game.friends (a, b, asked_by) values (least(mine, other), greatest(mine, other), mine) on conflict do nothing;
  if not found then
    -- They had asked already: asking back is a yes.
    update game.friends set accepted = true where a = least(mine, other) and b = greatest(mine, other) and asked_by = other;
  end if;
  select * into f from game.friends where a = least(mine, other) and b = greatest(mine, other);
  return case when f.accepted then 'friends' else 'asked' end;
end $$;

/* For a player whose code got around. Friends stay. */
create function public.new_friend_code() returns text language plpgsql security definer set search_path = '' as $$
declare c text := game.code(8);
begin
  update game.players set friend_code = c where id = game.me();
  return c;
end $$;

create function public.accept_friend(p_player uuid) returns void language plpgsql security definer set search_path = '' as $$
declare mine uuid := game.me();
begin
  update game.friends set accepted = true where a = least(mine, p_player) and b = greatest(mine, p_player) and asked_by = p_player;
  if not found then raise exception 'no_request'; end if;
end $$;

/* Ends a friendship, or turns down or takes back a request. An open trade between the two ends with it. */
create function public.remove_friend(p_player uuid) returns void language plpgsql security definer set search_path = '' as $$
declare mine uuid := game.me();
begin
  update game.trades set state = 'cancelled', changed_at = now() where a = least(mine, p_player) and b = greatest(mine, p_player) and state = 'open';
  delete from game.friends where a = least(mine, p_player) and b = greatest(mine, p_player);
end $$;

create function public.my_friends() returns jsonb language sql stable security definer set search_path = '' as $$
  with m as materialized (select game.me() id)
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'state', case when f.accepted then 'friend' when f.asked_by = m.id then 'asked' else 'asks' end,
    'seenAt', case when f.accepted then p.seen_at end,
    'trade', (select t.id from game.trades t where t.a = f.a and t.b = f.b and t.state = 'open' and t.changed_at > now() - interval '1 day'))
    order by f.accepted, p.seen_at desc), '[]')
  from m join game.friends f on m.id in (f.a, f.b) join game.players p on p.id = case when f.a = m.id then f.b else f.a end $$;

-- ---------------------------------------------------------------- trading

create function public.see_trade(p_trade uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare mine uuid := game.me(); t game.trades; i_am_a boolean; other game.players; my_ids bigint[]; their_ids bigint[];
begin
  select * into t from game.trades where id = p_trade and mine in (a, b);
  if t.id is null then raise exception 'no_trade'; end if;
  i_am_a := t.a = mine;
  select * into other from game.players where id = case when i_am_a then t.b else t.a end;
  my_ids := case when i_am_a then t.a_cards else t.b_cards end;
  their_ids := case when i_am_a then t.b_cards else t.a_cards end;
  return jsonb_build_object('id', t.id, 'version', t.version, 'friend', jsonb_build_object('id', other.id, 'name', other.name),
    'state', case when t.state = 'open' and t.changed_at < now() - interval '1 day' then 'cancelled' else t.state end,
    'mine', case when t.state = 'done' then t.record -> (case when i_am_a then 'a' else 'b' end) else (select coalesce(jsonb_agg(game.card_json(c) order by c.id), '[]') from game.cards c where c.id = any (my_ids) and c.owner = mine) end,
    'theirs', case when t.state = 'done' then t.record -> (case when i_am_a then 'b' else 'a' end) else (select coalesce(jsonb_agg(game.card_json(c) order by c.id), '[]') from game.cards c where c.id = any (their_ids) and c.owner = other.id) end,
    'myYes', case when i_am_a then t.a_yes else t.b_yes end, 'theirYes', case when i_am_a then t.b_yes else t.a_yes end);
end $$;

/* What a friend could trade, so that players can see what to ask for. */
create function public.friend_cards(p_friend uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_friend is null or not game.are_friends(game.me(), p_friend) then raise exception 'not_friends'; end if;
  return (select coalesce(jsonb_agg(game.card_json(c) order by c.id), '[]') from game.cards c where c.owner = p_friend and c.tradable and c.stage = 1);
end $$;

create function public.start_trade(p_friend uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare mine uuid := game.me(); x uuid := least(mine, p_friend); y uuid := greatest(mine, p_friend); t uuid;
begin
  if p_friend is null or not game.are_friends(mine, p_friend) then raise exception 'not_friends'; end if;
  -- A trade nobody has touched for a day is over.
  update game.trades set state = 'cancelled' where a = x and b = y and state = 'open' and changed_at < now() - interval '1 day';
  insert into game.trades (a, b, asked_by) values (x, y, mine) on conflict do nothing;
  select id into t from game.trades where a = x and b = y and state = 'open';
  return public.see_trade(t);
end $$;

create function public.offer_cards(p_trade uuid, p_cards bigint[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare mine uuid := game.me(); t game.trades; ids bigint[];
begin
  select coalesce(array_agg(distinct c order by c), '{}') into ids from unnest(p_cards) c where c is not null;
  select * into t from game.trades where id = p_trade and mine in (a, b) for update;
  if t.id is null then raise exception 'no_trade'; end if;
  if t.state <> 'open' or t.changed_at < now() - interval '1 day' then raise exception 'trade_over'; end if;
  if cardinality(ids) > (select cards_a_side from game.settings) then raise exception 'too_many_cards'; end if;
  if (select count(*) from game.cards where id = any (ids) and owner = mine and tradable and stage = 1) <> cardinality(ids) then raise exception 'card_not_tradable'; end if;
  update game.trades set a_cards = case when a = mine then ids else a_cards end, b_cards = case when b = mine then ids else b_cards end,
    version = version + 1, a_yes = false, b_yes = false, changed_at = now() where id = t.id;
  return public.see_trade(t.id);
end $$;

/* A yes to exactly the version the player is looking at. The second yes swaps the cards, all of them or none. */
create function public.confirm_trade(p_trade uuid, p_version int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare mine uuid := game.me(); t game.trades; s game.settings; p game.players; ids bigint[]; sides text[]; n int;
begin
  select * into t from game.trades where id = p_trade and mine in (a, b) for update;
  if t.id is null then raise exception 'no_trade'; end if;
  if t.state = 'done' then return public.see_trade(t.id); end if;
  if t.state <> 'open' or t.changed_at < now() - interval '1 day' then raise exception 'trade_over'; end if;
  if t.version is distinct from p_version then raise exception 'offer_changed'; end if;
  if not game.are_friends(t.a, t.b) then raise exception 'not_friends'; end if;
  select * into s from game.settings;
  -- Always locked in the same order, so that two trades at once can't block each other.
  for p in select * from game.players where id in (t.a, t.b) order by id for update loop
    if game.waits_until(p) is not null then raise exception '%', case when p.id = mine then 'you_wait' else 'friend_waits' end; end if;
    if game.trades_left(p.id) < 1 then raise exception '%', case when p.id = mine then 'enough_trades' else 'friend_enough_trades' end; end if;
  end loop;
  ids := t.a_cards || t.b_cards;
  perform 1 from game.cards where id = any (ids) order by id for update;
  select count(*) into n from game.cards where stage = 1 and tradable and ((id = any (t.a_cards) and owner = t.a) or (id = any (t.b_cards) and owner = t.b));
  if n <> cardinality(ids) then raise exception 'card_gone'; end if;
  select array_agg(x) into sides from (
    select string_agg(k.rarity || case when s.same_finish then c.finish else '' end, ',' order by game.rank(k.rarity), c.finish) x
    from unnest(array['a', 'b']) side
    left join game.cards c on c.id = any (case side when 'a' then t.a_cards else t.b_cards end) left join game.creatures k on k.id = c.creature group by side) q;
  if cardinality(t.a_cards) = 0 or sides[1] is distinct from sides[2] then raise exception 'not_fair'; end if;
  update game.trades set a_yes = a_yes or a = mine, b_yes = b_yes or b = mine, changed_at = now() where id = t.id returning * into t;
  if t.a_yes and t.b_yes then
    update game.trades set state = 'done', record = jsonb_build_object(
      'a', (select jsonb_agg(game.card_json(c) order by c.id) from game.cards c where c.id = any (t.a_cards)),
      'b', (select jsonb_agg(game.card_json(c) order by c.id) from game.cards c where c.id = any (t.b_cards))) where id = t.id;
    update game.cards set owner = case when owner = t.a then t.b else t.a end, training = 0, source = 'trade', got_at = now() where id = any (ids);
  end if;
  return public.see_trade(t.id);
end $$;

create function public.cancel_trade(p_trade uuid) returns void language plpgsql security definer set search_path = '' as $$
declare mine uuid := game.me();
begin
  update game.trades set state = 'cancelled', changed_at = now() where id = p_trade and mine in (a, b) and state = 'open';
end $$;

-- ---------------------------------------------------------------- who may call what

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'game'::regnamespace loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['public.start_account(text)', 'public.my_account()', 'public.set_my_name(text)', 'public.put_save(jsonb)', 'public.get_save()',
    'public.import_creatures(text[])', 'public.my_cards()', 'public.make_recovery_code()', 'public.use_recovery_code(text)', 'public.delete_my_account()',
    'public.pack_list()', 'public.claim_reward(text,text)', 'public.open_pack(text,uuid)', 'public.ask_friend(text)', 'public.new_friend_code()', 'public.accept_friend(uuid)',
    'public.remove_friend(uuid)', 'public.my_friends()', 'public.see_trade(uuid)', 'public.friend_cards(uuid)', 'public.start_trade(uuid)', 'public.offer_cards(uuid,bigint[])',
    'public.confirm_trade(uuid,int)', 'public.cancel_trade(uuid)']::regprocedure[] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
