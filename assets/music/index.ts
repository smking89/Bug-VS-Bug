// Battle music for Bug VS Bug: Infinite Warfare. Three versions of one 64-bar tune (144 BPM, E minor,
// exactly 106.6667 s), bar for bar the same, so the game can fade between them at any moment.
export type MusicLevel = 'calm' | 'battle' | 'final';
export const MUSIC_SECONDS = 5120000 / 48000;
export const MUSIC_VOLUME = 0.55; // leaves room for the sound effects

/** Which version a moment in the battle calls for. */
export function musicFor(b: { phase: string; wave: number; lastWave?: number }): MusicLevel | null {
  if (b.phase === 'won' || b.phase === 'lost') return null;
  if (b.phase !== 'wave') return 'calm';
  // Campaign: the last two waves. Infinite mode (no lastWave): every fifth wave.
  return (b.lastWave ? b.wave >= b.lastWave - 1 : b.wave % 5 === 0) ? 'final' : 'battle';
}
export { MUSIC_TEST, setMusic, setMusicMuted, setMusicVolume, pauseMusic } from './player';
