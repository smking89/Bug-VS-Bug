-- Gifts: the game's owner gives players packs, cards and coins.
-- Who the owner is stands in game.players.owner, which no function of the app can change: it is set by hand
-- on the server (update game.players set owner = true where friend_code = '...'). It belongs to the account,
-- so it moves with a recovery code to a new phone. Every gift is written down and stays, also when a player leaves.

alter table game.players add column owner boolean not null default false;
alter table game.settings
  add column gift_packs_most int not null default 100,
  add column gift_cards_most int not null default 20,
  add column gift_coins_most int not null default 1000000;

create table game.gifts (
  id bigint generated always as identity primary key,
  from_player uuid references game.players on delete set null,
  from_name text not null,
  to_player uuid references game.players on delete set null,
  to_name text not null,
  to_code text not null,
  kind text not null check (kind in ('pack', 'card', 'coins')),
  what text,
  finish text,
  amount int not null check (amount > 0),
  note text not null default '',
  at timestamptz not null default now(),
  /* Set when the player's game has shown it (and, for coins, added them). */
  taken_at timestamptz
);
create index on game.gifts (to_player) where taken_at is null;
alter table game.gifts enable row level security;

create function game.owner() returns uuid language plpgsql stable set search_path = '' as $$
declare found uuid;
begin
  select id into found from game.players where auth_user = (select auth.uid()) and owner;
  if found is null then raise exception 'not_owner'; end if;
  return found;
end $$;

create function game.gift_json(g game.gifts) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', g.id, 'kind', g.kind, 'what', g.what, 'finish', g.finish, 'amount', g.amount, 'note', g.note, 'at', g.at,
    'to', g.to_name, 'toCode', g.to_code, 'taken', g.taken_at is not null,
    'name', case g.kind when 'pack' then (select name from game.packs where id = g.what) when 'card' then (select name from game.creatures where id = g.what) else 'Coins' end) $$;

-- Owner only: look for players by friend code or by the start of a name.
create function public.find_players(p_text text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t text := btrim(coalesce(p_text, ''));
begin
  perform game.owner();
  if t = '' then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'name', q.name, 'friendCode', q.friend_code, 'seenAt', q.seen_at,
      'cards', (select count(*) from game.cards where owner = q.id)) order by q.seen_at desc), '[]'::jsonb)
    from (select * from game.players p
      where p.friend_code = upper(regexp_replace(t, '[^A-Za-z0-9]', '', 'g')) or lower(p.name) like replace(replace(replace(lower(t), '\', '\\'), '%', '\%'), '_', '\_') || '%'
      order by p.seen_at desc limit 20) q);
end $$;

-- Owner only: give. Packs and cards are the player's at once; coins are added by the player's game when it shows the gift.
create function public.give(p_player uuid, p_kind text, p_what text, p_amount int, p_finish text default 'normal', p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := game.owner(); s game.settings; who game.players; mine game.players; k game.creatures; g game.gifts; fin text := null; what text := p_what;
begin
  select * into s from game.settings;
  select * into mine from game.players where id = me;
  select * into who from game.players where id = p_player for update;
  if who.id is null then raise exception 'no_player'; end if;
  if p_amount is null or p_amount < 1 then raise exception 'bad_amount'; end if;
  if p_kind = 'pack' then
    if not exists (select 1 from game.packs where id = p_what) then raise exception 'no_pack'; end if;
    if p_amount > s.gift_packs_most then raise exception 'too_much'; end if;
    insert into game.packs_owned (player, pack, count) values (who.id, p_what, p_amount)
      on conflict (player, pack) do update set count = game.packs_owned.count + excluded.count;
  elsif p_kind = 'card' then
    select * into k from game.creatures where id = p_what;
    if k.id is null then raise exception 'no_creature'; end if;
    if p_amount > s.gift_cards_most then raise exception 'too_much'; end if;
    fin := coalesce(p_finish, 'normal');
    if fin not in ('normal', 'foil', 'full', 'glass') or (fin = 'glass' and not k.glass) then raise exception 'bad_finish'; end if;
    insert into game.cards (owner, creature, finish, source) select who.id, k.id, fin, 'gift' from generate_series(1, p_amount);
  elsif p_kind = 'coins' then
    if p_amount > s.gift_coins_most then raise exception 'too_much'; end if;
    what := null;
  else raise exception 'bad_kind';
  end if;
  insert into game.gifts (from_player, from_name, to_player, to_name, to_code, kind, what, finish, amount, note)
    values (me, mine.name, who.id, who.name, who.friend_code, p_kind, what, fin, p_amount, left(btrim(coalesce(p_note, '')), 80)) returning * into g;
  return game.gift_json(g);
end $$;

-- Owner only: the record, newest first.
create function public.gifts_given(p_most int default 50) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform game.owner();
  return (select coalesce(jsonb_agg(game.gift_json(g) order by g.id desc), '[]'::jsonb)
    from (select * from game.gifts order by id desc limit least(greatest(coalesce(p_most, 50), 1), 200)) g);
end $$;

-- Every player: gifts that have not been shown yet, and saying that they were.
create function public.my_gifts() returns jsonb language sql security definer set search_path = '' as $$
  select coalesce(jsonb_agg(game.gift_json(g) order by g.id), '[]'::jsonb) from game.gifts g where g.to_player = game.me() and g.taken_at is null $$;
create function public.took_gifts(p_gifts bigint[]) returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update game.gifts set taken_at = now() where to_player = game.me() and taken_at is null and id = any (coalesce(p_gifts, '{}'));
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.my_account() returns jsonb language plpgsql security definer set search_path = '' as $$
declare p game.players;
begin
  update game.players set seen_at = now() where id = game.me() returning * into p;
  return jsonb_build_object(
    'id', p.id, 'name', p.name, 'friendCode', p.friend_code, 'hasRecoveryCode', p.recovery_hash is not null, 'imported', p.imported,
    'savedAt', (select saved_at from game.saves where player = p.id),
    'packs', (select coalesce(jsonb_object_agg(pack, count), '{}') from game.packs_owned where player = p.id and count > 0),
    'luckIn', (select greatest(1, k.luck_after - p.dry) from game.packs k where k.id = 'booster'),
    'dailyReady', not exists (select 1 from game.claims where player = p.id and reward = 'daily' and ref = (now() at time zone 'utc')::date::text),
    'tradesFrom', game.waits_until(p), 'tradesLeft', game.trades_left(p.id),
    'requests', (select count(*) from game.friends where p.id in (a, b) and not accepted and asked_by <> p.id),
    'trades', (select count(*) from game.trades where p.id in (a, b) and state = 'open' and changed_at > now() - interval '1 day'),
    'owner', p.owner, 'gifts', (select count(*) from game.gifts where to_player = p.id and taken_at is null));
end $$;

do $$ declare f text; begin
  foreach f in array array['game.owner()', 'game.gift_json(game.gifts)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['public.find_players(text)', 'public.give(uuid, text, text, int, text, text)', 'public.gifts_given(int)', 'public.my_gifts()', 'public.took_gifts(bigint[])'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
