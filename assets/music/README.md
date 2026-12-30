# Battle music

An original theme for Bug VS Bug: Infinite Warfare. 144 BPM, E minor, 64 bars, 1:46.67 per loop.

| File | Use |
|---|---|
| music_calm | Setting up, and between waves: pizzicato strings, marimba, flute, clarinet, hand drums |
| music_battle | Normal waves: drum kit, electric guitars, bass, horns, strings |
| music_final | Final waves: adds trumpets, tuba, timpani, anvil, lead guitar, double kick |
| music_to_final.mp3 | Plays once over the change into the final version: a cymbal swell and a gong hit after 3.33 s |

`.m4a` is for iOS and Android, `.web.mp3` for web. `player.ts` / `player.web.ts` loop them without a gap and fade between them at the same bar.
Use: `setMusic(musicFor({ phase, wave, lastWave }))`, `setMusicMuted`, `pauseMusic`.

## Licence
The tune was written for this game. Every note is played from recordings released as CC0 (public domain, commercial use allowed, no credit needed):
VSCO 2 Community Edition and VCSL (Versilian Studios); Black And Green Guitars, Growlybass and Big Rusty Drums (Karoryfer Samples).

## Changing it
`source/`: song.py (notes and chords), build.py (which instrument plays what), mix.py (balance), export.py (files), check.py (tuning and timing).
