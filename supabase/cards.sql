-- Written by scripts/make-server-cards.mjs. Safe to run again.
insert into game.creatures (id, kind, name, rarity, in_packs, glass) values
  ('ant-swarm', 'bug', 'Ant Swarm', 'N', true, true),
  ('spitter', 'bug', 'Spitter', 'N', true, true),
  ('toxic-caterpillar', 'bug', 'Toxic Caterpillar', 'N', true, true),
  ('needle-mosquito', 'bug', 'Needle Mosquito', 'N', true, true),
  ('digger-cricket', 'bug', 'Digger Cricket', 'N', true, true),
  ('nectar-firefly', 'bug', 'Nectar Firefly', 'N', true, true),
  ('boulder-dung', 'bug', 'Boulder Dung', 'N', true, true),
  ('glow-grub', 'bug', 'Glow Grub', 'N', true, true),
  ('pebble-pillbug', 'bug', 'Pebble Pillbug', 'N', true, true),
  ('dewdrop-aphid', 'bug', 'Dewdrop Aphid', 'N', true, true),
  ('cinder-flea', 'bug', 'Cinder Flea', 'N', true, true),
  ('leafhopper-scout', 'bug', 'Leafhopper Scout', 'N', true, true),
  ('rhino-beetle', 'bug', 'Rhino Beetle', 'R', true, true),
  ('web-weaver', 'bug', 'Web Weaver', 'R', true, true),
  ('leaf-archer', 'bug', 'Leaf Archer', 'R', true, true),
  ('ladybug-medic', 'bug', 'Ladybug Medic', 'R', true, true),
  ('bombardier', 'bug', 'Bombardier', 'R', true, true),
  ('tide-strider', 'bug', 'Tide Strider', 'R', true, true),
  ('stick-sniper', 'bug', 'Stick Sniper', 'R', true, true),
  ('gale-cicada', 'bug', 'Gale Cicada', 'R', true, true),
  ('moss', 'guardian', 'Moss', 'R', true, false),
  ('steel', 'guardian', 'Steel', 'R', true, false),
  ('gale', 'guardian', 'Gale', 'R', true, false),
  ('mirage-scarab', 'bug', 'Mirage Scarab', 'R', true, true),
  ('blight-roach', 'bug', 'Blight Roach', 'R', true, true),
  ('lantern-beetle', 'bug', 'Lantern Beetle', 'R', true, true),
  ('frostbite-weevil', 'bug', 'Frostbite Weevil', 'R', true, true),
  ('static-cricket', 'bug', 'Static Cricket', 'R', true, true),
  ('glow-scorpion', 'bug', 'Glow Scorpion', 'SR', true, true),
  ('thorn-cannon', 'bug', 'Thorn Cannon', 'SR', true, true),
  ('frost-moth', 'bug', 'Frost Moth', 'SR', true, true),
  ('volt-dragonfly', 'bug', 'Volt Dragonfly', 'SR', true, true),
  ('dune-antlion', 'bug', 'Dune Antlion', 'SR', true, true),
  ('blade-centipede', 'bug', 'Blade Centipede', 'SR', true, true),
  ('scorpwasp', 'hybrid', 'Scorpwasp', 'SR', false, false),
  ('voltwasp', 'hybrid', 'Voltwasp', 'SR', false, false),
  ('crystal-scorpion', 'hybrid', 'Crystal Scorpion', 'SR', false, false),
  ('spider-commander', 'hybrid', 'Spider Commander', 'SR', false, false),
  ('frost', 'guardian', 'Frost', 'SR', true, false),
  ('tide', 'guardian', 'Tide', 'SR', true, false),
  ('venom', 'guardian', 'Venom', 'SR', true, false),
  ('dune', 'guardian', 'Dune', 'SR', true, false),
  ('trapdoor-spider', 'bug', 'Trapdoor Spider', 'SR', true, true),
  ('solstice-cicada', 'bug', 'Solstice Cicada', 'SR', true, true),
  ('mire-leech', 'bug', 'Mire Leech', 'SR', true, true),
  ('whirlwind-lacewing', 'bug', 'Whirlwind Lacewing', 'SR', true, true),
  ('permafrost-earwig', 'bug', 'Permafrost Earwig', 'SR', true, true),
  ('blade-mantis', 'bug', 'Blade Mantis', 'SSR', true, true),
  ('steel-stag', 'bug', 'Steel Stag', 'SSR', true, true),
  ('magma-beetle', 'bug', 'Magma Beetle', 'SSR', true, true),
  ('steel-centistag', 'hybrid', 'Steel Centistag', 'SSR', false, false),
  ('magmafrost-beetle', 'hybrid', 'Magmafrost Beetle', 'SSR', false, false),
  ('rhinomantis', 'hybrid', 'Rhinomantis', 'SSR', false, false),
  ('radiant-moth', 'hybrid', 'Radiant Moth', 'SSR', false, false),
  ('venom-tanker', 'hybrid', 'Venom Tanker', 'SSR', false, false),
  ('twin-bombard', 'hybrid', 'Twin Bombard', 'SSR', false, false),
  ('violet', 'guardian', 'Violet', 'SSR', true, false),
  ('magma', 'guardian', 'Magma', 'SSR', true, false),
  ('crimson', 'guardian', 'Crimson', 'SSR', true, false),
  ('glacier', 'guardian', 'Glacier', 'SSR', true, false),
  ('storm', 'guardian', 'Storm', 'SSR', true, false),
  ('eclipse-moth', 'bug', 'Eclipse Luna Moth', 'SSR', true, true),
  ('sunburst-wasp', 'bug', 'Sunburst Jewel Wasp', 'SSR', true, true),
  ('acid-bombardier', 'bug', 'Acid Bombardier', 'SSR', true, true),
  ('glacier-mammoth', 'bug', 'Glacier Mammoth Beetle', 'SSR', true, true),
  ('storm-termite-queen', 'bug', 'Storm Termite Queen', 'SSR', true, true),
  ('dragon-emperor', 'hybrid', 'Dragon Emperor', 'UR', false, false),
  ('celestial-empress', 'hybrid', 'Celestial Empress', 'UR', false, false),
  ('gold', 'guardian', 'Gold', 'UR', true, false),
  ('diamond', 'guardian', 'Diamond', 'UR', true, false),
  ('jadehorn', 'bug', 'Jadehorn', 'UR', true, true),
  ('emberfang', 'reptile', 'Emberfang', 'UR', true, false),
  ('mantis-sovereign', 'hybrid', 'Mantis Sovereign', 'UR', false, false),
  ('solaris-monarch', 'hybrid', 'Solaris Monarch', 'UR', false, false),
  ('cataclysm-worm', 'hybrid', 'Cataclysm Worm', 'UR', false, false),
  ('tempest-archon', 'hybrid', 'Tempest Archon', 'UR', false, false),
  ('crystalline-behemoth', 'hybrid', 'Crystalline Behemoth', 'UR', false, false)
on conflict (id) do update set kind = excluded.kind, name = excluded.name, rarity = excluded.rarity, in_packs = excluded.in_packs, glass = excluded.glass;

insert into game.settings (starter_cards) values (array['nectar-firefly', 'rhino-beetle', 'spitter', 'web-weaver', 'glow-scorpion', 'thorn-cannon', 'gold', 'frost', 'moss', 'violet', 'magma'])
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
  ('campaign', 'booster', null, array['level-1', 'level-2', 'level-3', 'level-4', 'level-5', 'level-6', 'level-7', 'level-8'], null, null),
  ('boss', 'jumbo', 1, null, null, null),
  -- Free packs while the game is being tried out. Ends by itself.
  ('test', 'booster', 50, null, null, '2027-02-15'),
  ('test-box', 'box', 5, null, null, '2027-02-15')
on conflict (id) do nothing;
