#!/bin/bash
# Builds the server on a throwaway Postgres on this computer and plays the rules. Needs only Postgres 16 or newer.
# supabase/tests/run.sh          check every rule
# supabase/tests/run.sh serve    keep it running for the game, on http://127.0.0.1:54999
set -eo pipefail
here=$(cd "$(dirname "$0")/.." && pwd); bin=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1); [ -n "$bin" ] || bin=$(dirname "$(command -v initdb)")
dir=$(mktemp -d); as=""; [ "$(id -u)" = 0 ] && { chown postgres "$dir"; as="runuser -u postgres --"; }
trap '$as "$bin/pg_ctl" -D "$dir/db" -m immediate stop >/dev/null 2>&1; rm -rf "$dir"' EXIT
$as "$bin/initdb" -D "$dir/db" -A trust -U postgres -E UTF8 --locale=C.UTF-8 >/dev/null
$as "$bin/pg_ctl" -D "$dir/db" -o "-k $dir -c listen_addresses= -c fsync=off" -l "$dir/log" -w start >/dev/null
run() { psql -h "$dir" -U postgres -v ON_ERROR_STOP=1 -q -X -A -t "$@"; }
run -f "$here/tests/stand-in.sql"
for f in "$here"/migrations/*.sql; do run -f "$f"; done
run -f "$here/cards.sql"; run -f "$here/cards.sql"
# "serve": keep it running behind a stand-in for the web API, to play the game against it (scripts/play-online.mjs).
if [ "$1" = serve ]; then run -c "update game.rewards set ends_at = now() + interval '1 day' where ends_at is not null"; node "$here/tests/stand-in-server.mjs" "$dir" "${2:-54999}"; exit; fi
run -f "$here/tests/rules.sql" 2>&1 | grep -v '^$' | sed 's/^psql:[^ ]* //; s/NOTICE:  //'
[ "$(run -c "select count(*) from game.players")" = 0 ]

# Everything at once: eight phones open the same three packs, and one card is promised to two friends.
run <<'S' >/dev/null
insert into auth.users (id) select ('00000000-0000-0000-0000-00000000000' || i)::uuid from generate_series(1, 3) i;
select set_config('request.jwt.claim.sub', id::text, false), public.start_account('p') from auth.users;
update game.settings set trades_a_day = 9, trade_wait_off_until = now() + interval '1 hour';
update game.packs_owned set count = 3;
insert into game.cards (id, owner, creature, source) overriding system value select 1000 + row_number() over (order by auth_user), id, 'spitter', 'test' from game.players;
insert into game.friends (a, b, asked_by, accepted) select x.id, y.id, x.id, true from game.players x join game.players y on x.id < y.id;
S
me() { echo "set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000$1';"; }
for i in 1 2 3 4 5 6 7 8; do { me 1; echo "select public.open_pack('booster', gen_random_uuid());"; } | run -o /dev/null 2>/dev/null & done; wait
[ "$(run -c "select count(*) from game.openings")" = 3 ] && echo "ok  three packs opened eight times at once give three packs" || { echo "ERROR: wrong number of packs"; exit 1; }
for n in 2 3; do
  { me 1; echo "select public.offer_cards((public.start_trade((select id from game.players where auth_user::text like '%$n')) ->> 'id')::uuid, array[1001]);"; me $n
    echo "select public.offer_cards(id, array[100$n]) from game.trades where state = 'open' and (select id from game.players where auth_user::text like '%$n') in (a, b); select public.confirm_trade(id, 3) from game.trades where state = 'open' and (select id from game.players where auth_user::text like '%$n') in (a, b);"; } | run -o /dev/null
done
for id in $(run -c "select id from game.trades"); do { me 1; echo "select public.confirm_trade('$id', 3);"; } | run -o /dev/null 2>/dev/null & done; wait
[ "$(run -c "select count(*) filter (where state = 'done') || ' ' || (select count(*) from game.cards where id in (1001, 1002, 1003)) from game.trades")" = "1 3" ] && echo "ok  a card promised to two friends at once goes to one of them" || { echo "ERROR: a card was traded twice"; exit 1; }
