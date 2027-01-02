# Rumble Kingdom

The battle, with merging, evolution, types and weather. One Expo project (SDK 58) for iPhone, Android and web.

After changing art or sounds, also run `node scripts/make-phone-art.mjs` or `node scripts/make-phone-sounds.mjs`: phones use their own lighter copies.

## Play it
1. Install Node 22.13 or newer, then in this folder run `npm install`.
2. `npx expo start`
3. Phone: install Expo Go, put the phone on the same Wi-Fi, scan the QR code. Computer: press `w`.
   If the phone can't connect, use `npx expo start --tunnel`.

The store version of Expo Go runs one SDK at a time (58 in December 2026). If it says the
project is incompatible, run `npx expo install expo@latest --fix`.

## Where things are
- `src/game/data.ts`: every balance number (costs, damage, health, waves, Nectar)
- `src/game/types.ts`: the types, what beats what, and what each weather helps
- `src/game/engine.ts`: battle rules, with no graphics in it; `npm test` covers it
- `src/ui/`: battle screen, title screen, card collection, layout for every screen shape
- `src/save.ts`: what is kept on the device (the team so far)
- `src/audio/sfx.ts`: which event makes which sound; files are in `assets/sfx`

## Change the art
`node scripts/import-art.mjs /path/to/art` copies the art the battle uses and finds animation
strips by name (`spitter_attack.png`, `fly_walk.png`). `manifest.json` beside the art gives frame
counts, grid columns, speed, the frame a strike lands on (`hit`) and where shots leave (`muzzle`).
Evolved forms are `<name>-2.png` and `<name>-3.png`; until they exist the earlier form is drawn larger.

## Checks
`npm test`, `npm run typecheck`, then `npm run build:web && node scripts/play-in-browser.mjs`
to play it in Chrome at five screen sizes.

## Accounts, packs, friends and trading
The server is a Supabase project. Everything it does is in `supabase/`:
- `migrations/`: the tables (all in the schema `game`, which the web API does not show) and the functions in `public` that the game may call. Nothing else is reachable.
- `cards.sql`: creatures, packs, odds and rewards. Written by `node scripts/make-server-cards.mjs`; run that again after adding creatures, then run the file on the server. Odds, limits and rewards can be changed on the server at any time, with no game update.
- `tests/run.sh`: builds the server on a throwaway Postgres and checks every rule, cheating included (a second or two).
- `tests/run.sh serve`, then `EXPO_PUBLIC_SERVER_URL=http://127.0.0.1:54999 EXPO_PUBLIC_TEST_TOOLS=1 npm run build:web && node scripts/play-online.mjs`: two players in two browsers open packs, become friends and trade.
- `node supabase/tests/live.mjs`: the same journey against the real server. Its test players delete themselves.

In the game: `src/online/` (`server.ts` is the only door to the server, `account.ts` what the player has) and `src/ui/online/OnlineScreen.tsx`.
The key in `src/online/config.ts` is the publishable one and is meant to be in the app. No other key may ever be in this repository.
A player gets an account at the first start, with no email or password. Battles work without a connection.

### The gate between store and inventory

Nothing is written to what a player owns from outside the pack and trade rules unless it passes `game.redeem`. The store side (`game.sign_ticket`, database role `rk_store`) can only sign a ticket; the inventory side (`game.redeem`, role `rk_inventory`) checks that the ticket is well formed and fresh, signed with the key, and never used before, and only then writes. Anything else lands in `game.quarantine` and changes nothing. The key lives in Supabase Vault (`rk_ticket_key`), never in this repository. New ways of earning or buying things call `game.redeem(game.sign_ticket(...))` from their own server function.
