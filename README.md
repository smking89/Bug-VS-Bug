# Bug VS Bug: Infinite Swarm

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
