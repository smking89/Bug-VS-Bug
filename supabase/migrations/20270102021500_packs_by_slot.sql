-- Packs the way the pack sample opens them (project thread "Create booster pack opening"): odds for each
-- place in a pack, no creature twice in a pack, a rare God pack, and an SSR or better at the latest in the 30th booster.

drop function game.roll_rarity(text, int), game.roll_finish(text), game.roll_creature(text);
drop table game.rarity_odds, game.finish_odds;

/* The chances for one place in a pack. */
create table game.slot_odds (
  slot text not null,
  rarity text not null check (rarity in ('N', 'R', 'SR', 'SSR', 'UR')),
  percent numeric not null check (percent > 0),
  primary key (slot, rarity)
);
/* What a special card looks like. Looks only: no finish is stronger. */
create table game.finish_odds (
  finish text primary key check (finish in ('foil', 'full', 'glass')),
  percent numeric not null check (percent > 0)
);
alter table game.slot_odds enable row level security;
alter table game.finish_odds enable row level security;

alter table game.packs
  drop column cards, drop column least_finish,
  /* The place each card comes from, in order. A box is this many times over. */
  add column slots text[] not null default '{}',
  /* Percent of packs in which every card comes from the place "god". */
  add column god_percent numeric not null default 0,
  /* The last card comes from the place "luck" once this many packs in a row had nothing as rare as SSR. */
  add column luck_after int,
  /* A box holds at least this many special cards. */
  add column special_least int not null default 0;
alter table game.settings add column special_percent numeric not null default 2.5;
alter table game.creatures add column glass boolean not null default false;
/* Boosters opened since the last SSR or UR. */
alter table game.players add column dry int not null default 0;
alter table game.cards drop constraint cards_finish_check, add constraint cards_finish_check check (finish in ('normal', 'foil', 'full', 'glass'));

create function game.roll_slot(p_slot text) returns text language sql volatile set search_path = '' as $$
  with odds as (select rarity, sum(percent) over (order by game.rank(rarity)) up_to, sum(percent) over () whole from game.slot_odds where slot = p_slot),
       d as materialized (select game.dice() v)
  select rarity from odds, d where d.v * whole < up_to order by up_to limit 1 $$;
/* A special look, for sure. Glass exists only for some creatures; the others get foil. */
create function game.roll_finish(p_creature text) returns text language sql volatile set search_path = '' as $$
  with odds as (select finish, sum(percent) over (order by finish) up_to, sum(percent) over () whole from game.finish_odds),
       d as materialized (select game.dice() v)
  select case when finish = 'glass' and not (select glass from game.creatures where id = p_creature) then 'foil' else finish end
  from odds, d where d.v * whole < up_to order by up_to limit 1 $$;
/* One creature of this rarity, and not one of p_taken while there are others. */
create function game.roll_creature(p_rarity text, p_taken text[]) returns text language sql volatile set search_path = '' as $$
  with pool as (select id, not id = any (p_taken) fresh from game.creatures where in_packs and rarity = p_rarity),
       pick as (select id, row_number() over (order by id) - 1 n, count(*) over () many from pool where fresh or not exists (select 1 from pool where fresh)),
       d as materialized (select game.dice() v)
  select id from pick, d where n = floor(d.v * many) $$;

create or replace function public.pack_list() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'packs', (select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'slots', p.slots, 'times', p.times, 'leastRarity', p.least_rarity,
      'godPercent', p.god_percent, 'luckAfter', p.luck_after, 'specialLeast', p.special_least) order by p.place) from game.packs p),
    'slots', (select jsonb_object_agg(slot, odds) from (select slot, jsonb_object_agg(rarity, percent) odds from game.slot_odds group by slot) q),
    'specialPercent', (select special_percent from game.settings),
    'finishes', (select jsonb_object_agg(finish, percent) from game.finish_odds)) $$;

drop function public.open_pack(text, uuid);
/* Rolls the cards, hands them over and remembers the answer: the same request always shows the same cards.
   Returns {packs: [{cards, god, best}], luckIn}: one pack, or the ten of a box, each with its rarest card last. */
create function public.open_pack(p_pack text, p_request uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  mine uuid := game.me(); p game.packs; s game.settings; before jsonb; gap int; size int; n int; i int; at int;
  plan text[]; rar text[]; gods boolean[] := '{}'; taken text[]; got text;
  all_rar text[] := '{}'; all_got text[] := '{}'; all_fin text[] := '{}';
  c game.cards; row record; cards jsonb; packs jsonb := '[]'; result jsonb;
begin
  if p_request is null then raise exception 'bad_request'; end if;
  select pl.dry into gap from game.players pl where pl.id = mine for update;
  select o.cards into before from game.openings o where o.player = mine and o.request = p_request;
  if before is not null then return before; end if;
  select * into p from game.packs where id = p_pack;
  select * into s from game.settings;
  update game.packs_owned set count = count - 1 where player = mine and pack = p_pack and count > 0;
  if p.id is null or not found then raise exception 'no_pack'; end if;
  size := cardinality(p.slots);

  -- How rare each card is.
  for n in 1 .. p.times loop
    plan := p.slots;
    gods := gods || (p.god_percent > 0 and game.dice() * 100 < p.god_percent);
    if gods[n] then plan := array_fill('god'::text, array[size]);
    elsif p.luck_after is not null and gap >= p.luck_after - 1 then plan[size] := 'luck'; end if;
    rar := array(select game.roll_slot(plan[k]) from generate_subscripts(plan, 1) k order by k);
    if array_position(rar, null) is not null then raise exception 'pack_is_empty'; end if;
    if p.times = 1 and p.least_rarity is not null and (select max(game.rank(r)) from unnest(rar) r) < game.rank(p.least_rarity) then rar[size] := p.least_rarity; end if;
    if p.luck_after is not null then gap := case when (select max(game.rank(r)) from unnest(rar) r) >= game.rank('SSR') then 0 else gap + 1 end; end if;
    all_rar := all_rar || rar;
  end loop;
  -- What a whole box promises: the last card of one of its packs is rolled again.
  if p.times > 1 and p.least_rarity is not null and (select max(game.rank(r)) from unnest(all_rar) r) < game.rank(p.least_rarity) then
    n := 1 + floor(game.dice() * p.times)::int;
    all_rar[n * size] := coalesce(game.roll_slot('luck'), p.least_rarity);
    -- Boosters since that one.
    gap := least(gap, p.times - n);
  end if;

  -- Which creature, never twice in one pack, and how it looks.
  for i in 1 .. size * p.times loop
    if (i - 1) % size = 0 then taken := '{}'; end if;
    got := game.roll_creature(all_rar[i], taken);
    if got is null then raise exception 'pack_is_empty'; end if;
    taken := taken || got; all_got := all_got || got;
    all_fin := all_fin || case when game.dice() * 100 < s.special_percent then game.roll_finish(got) else 'normal' end;
  end loop;
  while (select count(*) from unnest(all_fin) f where f <> 'normal') < least(p.special_least, size * p.times) loop
    i := 1 + floor(game.dice() * size * p.times)::int;
    if all_fin[i] = 'normal' then all_fin[i] := game.roll_finish(all_got[i]); end if;
  end loop;

  for n in 1 .. p.times loop
    cards := '[]';
    for row in select x.* from unnest(all_got, all_rar, all_fin) with ordinality x(creature, rarity, finish, place)
               where x.place between (n - 1) * size + 1 and n * size order by game.rank(x.rarity), x.finish <> 'normal', x.place loop
      insert into game.cards (owner, creature, finish, source) values (mine, row.creature, row.finish, 'pack') returning * into c;
      select count(*) into at from game.cards k where k.owner = mine and k.creature = row.creature;
      cards := cards || (game.card_json(c) || jsonb_build_object('fresh', at = 1, 'copy', at));
    end loop;
    packs := packs || jsonb_build_object('cards', cards, 'god', gods[n], 'best', cards -> -1 -> 'rarity');
  end loop;
  update game.players set dry = gap where id = mine;
  result := jsonb_build_object('packs', packs, 'luckIn', (select greatest(1, k.luck_after - gap) from game.packs k where k.id = 'booster'));
  insert into game.openings (player, request, pack, cards) values (mine, p_request, p.id, result);
  return result;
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
    'trades', (select count(*) from game.trades where p.id in (a, b) and state = 'open' and changed_at > now() - interval '1 day'));
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'game'::regnamespace loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  revoke all on function public.open_pack(text, uuid) from public, anon;
  grant execute on function public.open_pack(text, uuid) to authenticated;
end $$;
