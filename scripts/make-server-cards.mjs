// Writes the server's list of creatures, packs and odds from the game's own cards: supabase/cards.sql.
// Run it again after adding creatures, then run the file on the server. Nothing a player owns is touched.
import { readFileSync, writeFileSync } from 'node:fs';

const art = readFileSync('src/art.generated.ts', 'utf8'), unpainted = JSON.parse(readFileSync('src/painted.generated.ts', 'utf8').match(/= (\[.*\])/s)[1].replaceAll("'", '"'));
const cards = [...art.matchAll(/\{ id: '([^']+)', kind: '([^']+)', name: "([^"]+)", rarity: '([^']+)',[^\n]*? stage: (\d)/g)].filter((m) => m[5] === '1');
if (cards.length < 50) throw new Error(`Only ${cards.length} cards found in src/art.generated.ts`);
const data = readFileSync('src/game/data.ts', 'utf8'), list = (name) => [...data.match(new RegExp(`${name}: \\w+\\[\\] = \\[([^\\]]+)\\]`))[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const q = (s) => `'${s.replaceAll("'", "''")}'`;
const starters = [...list('STARTER_TEAM'), ...list('STARTER_GUARD')];
const levels = JSON.parse(readFileSync('src/data/campaign.json', 'utf8')).reduce((n, world) => n + world.levels.length, 0);

// Hybrids come from merging in a battle, so packs don't hold them. Glass cards exist for the painted bugs.
const rows = cards.map(([, id, kind, name, rarity]) => { const painted = !unpainted.includes(id); return `  (${q(id)}, ${q(kind)}, ${q(name)}, ${q(rarity)}, ${kind !== 'hybrid' && painted}, ${kind === 'bug' && painted})`; });
writeFileSync('supabase/cards.sql', `-- Written by scripts/make-server-cards.mjs. Safe to run again.
insert into game.creatures (id, kind, name, rarity, in_packs, glass) values
${rows.join(',\n')}
on conflict (id) do update set kind = excluded.kind, name = excluded.name, rarity = excluded.rarity, in_packs = excluded.in_packs, glass = excluded.glass;

insert into game.settings (starter_cards) values (array[${starters.map(q).join(', ')}])
on conflict (only_row) do update set starter_cards = excluded.starter_cards;

-- Packs, odds and rewards are set up once, with the numbers of the pack sample (project memory: booster-packs.md).
-- After that they are changed on the server, and no game update is needed.
insert into game.packs (id, name, slots, times, least_rarity, god_percent, luck_after, special_least, place) values
  ('mini', 'Mini Pack', '{common,common,good}', 1, null, 0, null, 0, 1),
  ('booster', 'Booster Pack', '{common,common,common,good,last}', 1, null, 0.1, 30, 0, 2),
  ('jumbo', 'Jumbo Pack', '{common,common,common,common,common,common,good,good,good,last}', 1, 'SR', 0, null, 0, 3),
  ('box', 'Booster Box', '{common,common,common,good,last}', 10, 'SSR', 0.1, 30, 1, 4)
on conflict (id) do nothing;
insert into game.slot_odds (slot, rarity, percent) values
  ('common', 'N', 100),
  ('good', 'R', 80), ('good', 'SR', 17), ('good', 'SSR', 2.5), ('good', 'UR', 0.5),
  ('last', 'R', 60), ('last', 'SR', 28), ('last', 'SSR', 10), ('last', 'UR', 2),
  ('god', 'SSR', 80), ('god', 'UR', 20),
  ('luck', 'SSR', 10), ('luck', 'UR', 2)
on conflict do nothing;
insert into game.finish_odds (finish, percent) values ('foil', 60), ('full', 30), ('glass', 10) on conflict do nothing;
insert into game.rewards (id, pack, a_day, refs, every, ends_at) values
  ('daily', 'mini', null, null, 'day', null),
  ('win', 'booster', 3, null, null, null),
  ('campaign', 'booster', null, array[${Array.from({ length: levels }, (_, i) => q(`level-${i + 1}`)).join(', ')}], null, null),
  ('boss', 'jumbo', 1, null, null, null),
  -- Free packs while the game is being tried out. Ends by itself.
  ('test', 'booster', 50, null, null, '2027-02-15'),
  ('test-box', 'box', 5, null, null, '2027-02-15')
on conflict (id) do nothing;
`);
console.log(`${cards.length} creatures, ${rows.filter((r) => r.includes(', true, ')).length} of them in packs; ${levels} levels; starters ${starters.join(', ')}`);
