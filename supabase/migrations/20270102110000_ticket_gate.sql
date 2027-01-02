-- The gate between "store" and "inventory".
-- Two parts of the server, each its own database role with only the rights its job needs:
--   rk_store      approves a grant and signs a ticket for it. It can not write a single card, pack or item.
--   rk_inventory  is the only one that writes what a player owns, and only for a ticket that passes three checks:
--                 1 the ticket is well formed and not expired, 2 its signature is right, 3 it was never used before
--                 and names a real player and a real thing.
-- A ticket that fails is written to game.quarantine and changes nothing. The sender learns only "refused".
-- The same ticket sent twice (a phone that lost its connection) gets the first answer again, and nothing is given twice.
-- The signing key is in Supabase Vault under the name rk_ticket_key. It is never in this repository:
--   select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'rk_ticket_key');
-- Real purchases come later: a receipt check (Apple, Google) becomes one more caller of game.sign_ticket.

create role rk_store nologin;
create role rk_inventory nologin;
grant rk_store, rk_inventory to postgres with set true;

/* Things a player can own besides cards and packs: skins, boards and the like. The shop fills this list. */
create table game.items (
  kind text not null,
  id text not null,
  name text not null,
  primary key (kind, id)
);
create table game.owned_items (
  player uuid not null references game.players on delete cascade,
  kind text not null,
  item text not null,
  source text not null,
  tx uuid not null,
  got_at timestamptz not null default now(),
  primary key (player, kind, item),
  foreign key (kind, item) references game.items
);
/* Every grant that went through the gate. tx makes each one happen once. */
create table game.grants (
  tx uuid primary key,
  ticket_hash text not null,
  player uuid references game.players on delete set null,
  kind text not null,
  what text,
  finish text,
  amount int not null,
  source text not null,
  result jsonb,
  at timestamptz not null default now()
);
create table game.quarantine (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  layer int not null,
  reason text not null,
  ticket text,
  player uuid,
  asked_by uuid
);
alter table game.items enable row level security;
alter table game.owned_items enable row level security;
alter table game.grants enable row level security;
alter table game.quarantine enable row level security;
alter table game.settings add column ticket_seconds int not null default 300;

/* The key, handed only to the two roles. */
create function game.ticket_key() returns text language plpgsql stable security definer set search_path = '' as $$
declare k text;
begin
  select decrypted_secret into k from vault.decrypted_secrets where name = 'rk_ticket_key';
  if k is null or length(k) < 16 then raise exception 'no_ticket_key'; end if;
  return k;
end $$;

-- Store: signs that a player may be given something. It checks nothing about the thing itself and writes nothing.
create function game.sign_ticket(p_player uuid, p_kind text, p_what text, p_amount int, p_finish text, p_source text, p_tx uuid default gen_random_uuid(), p_seconds int default null)
returns text language plpgsql security definer set search_path = '' as $$
declare body text;
begin
  body := translate(encode(convert_to(jsonb_build_object('v', 1, 'tx', p_tx, 'player', p_player, 'kind', p_kind, 'what', p_what, 'finish', p_finish, 'amount', p_amount, 'source', p_source,
    'exp', floor(extract(epoch from now()))::bigint + coalesce(p_seconds, (select ticket_seconds from game.settings)))::text, 'utf8'), 'base64'), E'\n', '');
  return body || '.' || encode(extensions.hmac(body, game.ticket_key(), 'sha256'), 'hex');
end $$;

create function game.quarantine_it(p_layer int, p_reason text, p_ticket text, p_player uuid) returns jsonb language plpgsql set search_path = '' as $$
declare who uuid;
begin
  -- Who was signed in when it happened, read from the request itself: this part has no business in the sign-in tables.
  begin who := coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid; exception when others then who := null; end;
  insert into game.quarantine (layer, reason, ticket, player, asked_by) values (p_layer, left(p_reason, 200), left(p_ticket, 2000), p_player, who);
  return jsonb_build_object('ok', false);
end $$;

-- Inventory: the only way anything is written to what a player owns from outside the pack and trade rules.
create function game.redeem(p_ticket text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare parts text[]; body text; sig text; t jsonb; v_tx uuid; v_player uuid; v_kind text; v_what text; v_finish text; v_amount int; v_source text;
  hash text; old game.grants; s game.settings; k game.creatures; answer jsonb; fresh boolean;
begin
  -- 1: well formed and still fresh.
  begin
    if p_ticket is null or length(p_ticket) > 2000 then raise exception 'shape'; end if;
    parts := string_to_array(p_ticket, '.');
    if array_length(parts, 1) <> 2 then raise exception 'shape'; end if;
    body := parts[1]; sig := parts[2];
    t := convert_from(decode(body, 'base64'), 'utf8')::jsonb;
    if t ->> 'v' is distinct from '1' then raise exception 'version'; end if;
    v_tx := (t ->> 'tx')::uuid; v_player := (t ->> 'player')::uuid; v_kind := t ->> 'kind'; v_what := t ->> 'what'; v_finish := t ->> 'finish';
    v_amount := (t ->> 'amount')::int; v_source := t ->> 'source';
    if v_tx is null or v_player is null or v_kind is null or v_amount is null or v_amount < 1 or coalesce(v_source, '') = '' then raise exception 'fields'; end if;
    if (t ->> 'exp')::bigint < extract(epoch from now()) then raise exception 'expired'; end if;
    if (t ->> 'exp')::bigint > extract(epoch from now()) + 900 then raise exception 'lives_too_long'; end if;
  exception when others then return game.quarantine_it(1, sqlerrm, p_ticket, null); end;
  -- 2: signed by the store.
  if sig is distinct from encode(extensions.hmac(body, game.ticket_key(), 'sha256'), 'hex') then return game.quarantine_it(2, 'signature', p_ticket, v_player); end if;
  -- 3: a real player, a real thing, and never used before.
  select * into s from game.settings;
  if not exists (select 1 from game.players where id = v_player) then return game.quarantine_it(3, 'no_player', p_ticket, v_player); end if;
  if v_kind = 'pack' then
    if not exists (select 1 from game.packs where id = v_what) or v_amount > s.gift_packs_most then return game.quarantine_it(3, 'bad_pack', p_ticket, v_player); end if;
  elsif v_kind = 'card' then
    select * into k from game.creatures where id = v_what;
    v_finish := coalesce(v_finish, 'normal');
    if k.id is null or v_amount > s.gift_cards_most or v_finish not in ('normal', 'foil', 'full', 'glass') or (v_finish = 'glass' and not k.glass) then return game.quarantine_it(3, 'bad_card', p_ticket, v_player); end if;
  elsif v_kind = 'coins' then
    if v_amount > s.gift_coins_most then return game.quarantine_it(3, 'bad_coins', p_ticket, v_player); end if;
  elsif v_kind like 'item:%' then
    if v_amount <> 1 or not exists (select 1 from game.items where kind = substr(v_kind, 6) and id = v_what) then return game.quarantine_it(3, 'bad_item', p_ticket, v_player); end if;
  else return game.quarantine_it(3, 'bad_kind', p_ticket, v_player);
  end if;
  hash := encode(extensions.digest(p_ticket, 'sha256'), 'hex');
  insert into game.grants (tx, ticket_hash, player, kind, what, finish, amount, source) values (v_tx, hash, v_player, v_kind, v_what, v_finish, v_amount, v_source)
    on conflict (tx) do nothing returning true into fresh;
  if fresh is not true then
    select * into old from game.grants where tx = v_tx;
    -- The very same ticket again is a retry and gets the first answer. Another ticket with a used number is an attack.
    if old.ticket_hash = hash and old.result is not null then return old.result || jsonb_build_object('again', true); end if;
    return game.quarantine_it(3, 'replayed', p_ticket, v_player);
  end if;
  if v_kind = 'pack' then
    insert into game.packs_owned (player, pack, count) values (v_player, v_what, v_amount) on conflict (player, pack) do update set count = game.packs_owned.count + excluded.count;
  elsif v_kind = 'card' then
    insert into game.cards (owner, creature, finish, source) select v_player, v_what, v_finish, v_source from generate_series(1, v_amount);
  elsif v_kind like 'item:%' then
    insert into game.owned_items (player, kind, item, source, tx) values (v_player, substr(v_kind, 6), v_what, v_source, v_tx) on conflict do nothing;
  end if;
  -- Coins are not on the server yet: the grant is only written down, and the gift tells the player's game.
  answer := jsonb_build_object('ok', true, 'tx', v_tx, 'kind', v_kind, 'what', v_what, 'amount', v_amount);
  update game.grants set result = answer where tx = v_tx;
  return answer;
end $$;

-- Each part gets its rights, and nothing else.
grant usage on schema game, extensions to rk_store, rk_inventory;
grant select (ticket_seconds) on game.settings to rk_store;
grant select on game.settings, game.players, game.packs, game.creatures, game.items to rk_inventory;
grant insert on game.cards, game.quarantine to rk_inventory;
grant select, insert, update on game.packs_owned, game.grants to rk_inventory;
grant select, insert on game.owned_items to rk_inventory;
-- Row level security is on for every table and only table owners pass it unasked, so each part is let through by name.
create policy store_reads on game.settings for select to rk_store using (true);
do $$ declare t text; begin
  foreach t in array array['settings', 'players', 'packs', 'creatures', 'items', 'packs_owned', 'grants', 'owned_items'] loop
    execute format('create policy inventory_reads on game.%I for select to rk_inventory using (true)', t);
  end loop;
  foreach t in array array['cards', 'quarantine', 'packs_owned', 'grants', 'owned_items'] loop
    execute format('create policy inventory_adds on game.%I for insert to rk_inventory with check (true)', t);
  end loop;
  foreach t in array array['packs_owned', 'grants'] loop
    execute format('create policy inventory_changes on game.%I for update to rk_inventory using (true) with check (true)', t);
  end loop;
end $$;
grant create on schema game to rk_store, rk_inventory;
alter function game.sign_ticket(uuid, text, text, int, text, text, uuid, int) owner to rk_store;
alter function game.redeem(text) owner to rk_inventory;
alter function game.quarantine_it(int, text, text, uuid) owner to rk_inventory;
revoke create on schema game from rk_store, rk_inventory;
do $$ declare f text; begin
  foreach f in array array['game.ticket_key()', 'game.sign_ticket(uuid, text, text, int, text, text, uuid, int)', 'game.redeem(text)', 'game.quarantine_it(int, text, text, uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function game.ticket_key() to rk_store, rk_inventory;
grant execute on function game.sign_ticket(uuid, text, text, int, text, text, uuid, int), game.redeem(text) to postgres;

-- The owner's gifts now go through the gate: give() checks and asks, the store signs, the inventory grants.
create or replace function public.give(p_player uuid, p_kind text, p_what text, p_amount int, p_finish text default 'normal', p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := game.owner(); s game.settings; who game.players; mine game.players; k game.creatures; g game.gifts; fin text := null; what text := p_what; got jsonb;
begin
  select * into s from game.settings;
  select * into mine from game.players where id = me;
  select * into who from game.players where id = p_player for update;
  if who.id is null then raise exception 'no_player'; end if;
  if p_amount is null or p_amount < 1 then raise exception 'bad_amount'; end if;
  if p_kind = 'pack' then
    if not exists (select 1 from game.packs where id = p_what) then raise exception 'no_pack'; end if;
    if p_amount > s.gift_packs_most then raise exception 'too_much'; end if;
  elsif p_kind = 'card' then
    select * into k from game.creatures where id = p_what;
    if k.id is null then raise exception 'no_creature'; end if;
    if p_amount > s.gift_cards_most then raise exception 'too_much'; end if;
    fin := coalesce(p_finish, 'normal');
    if fin not in ('normal', 'foil', 'full', 'glass') or (fin = 'glass' and not k.glass) then raise exception 'bad_finish'; end if;
  elsif p_kind = 'coins' then
    if p_amount > s.gift_coins_most then raise exception 'too_much'; end if;
    what := null;
  else raise exception 'bad_kind';
  end if;
  got := game.redeem(game.sign_ticket(who.id, p_kind, what, p_amount, fin, 'gift'));
  if got ->> 'ok' is distinct from 'true' then return jsonb_build_object('refused', true); end if;
  insert into game.gifts (from_player, from_name, to_player, to_name, to_code, kind, what, finish, amount, note)
    values (me, mine.name, who.id, who.name, who.friend_code, p_kind, what, fin, p_amount, left(btrim(coalesce(p_note, '')), 80)) returning * into g;
  return game.gift_json(g);
end $$;

-- What a player owns besides cards and packs.
create function public.my_items() returns jsonb language sql security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', o.kind, 'id', o.item, 'name', i.name, 'gotAt', o.got_at) order by o.got_at), '[]'::jsonb)
  from game.owned_items o join game.items i on i.kind = o.kind and i.id = o.item where o.player = game.me() $$;
-- Owner only: what the gate has stopped, newest first.
create function public.quarantined(p_most int default 50) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform game.owner();
  return (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'at', q.at, 'layer', q.layer, 'reason', q.reason, 'player', q.player) order by q.id desc), '[]'::jsonb)
    from (select * from game.quarantine order by id desc limit least(greatest(coalesce(p_most, 50), 1), 200)) q);
end $$;
revoke all on function public.my_items(), public.quarantined(int) from public, anon;
grant execute on function public.my_items(), public.quarantined(int) to authenticated;
