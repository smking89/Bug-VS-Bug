// Joins every short battle sound into one file for phones. A phone then needs only a few players that jump
// about in it, instead of opening a new one for almost every sound, which held the whole game up.
// Run after changing assets/sfx: node scripts/make-phone-sounds.mjs
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';

const RATE = 32000, GAP = 0.2, QUIET = 8;
const files = readdirSync('assets/sfx').filter((f) => /\.(mp3|wav)$/.test(f) && !/_loop\.|^boulder_roll\./.test(f)).sort();
const parts = [], at = {};
let n = 0;
for (const f of files) {
  const { stdout, status, stderr } = spawnSync('ffmpeg', ['-v', 'error', '-i', `assets/sfx/${f}`, '-ac', '1', '-ar', String(RATE), '-f', 's16le', '-'], { maxBuffer: 1e8 });
  if (status) throw new Error(`${f}: ${stderr}`);
  // Silence at the end of a recording is dropped.
  let end = stdout.length;
  while (end > 2 && Math.abs(stdout.readInt16LE(end - 2)) < 60) end -= 2;
  const name = f.replace(/\.\w+$/, '');
  at[name] = [+(n / 2 / RATE).toFixed(4), +(end / 2 / RATE).toFixed(3)];
  const gap = Buffer.alloc(Math.round(GAP * RATE) * 2);
  parts.push(stdout.subarray(0, end), gap);
  n += end + gap.length;
}
const quiet = n / 2 / RATE;
parts.push(Buffer.alloc(QUIET * RATE * 2)); n += QUIET * RATE * 2;
const head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + n, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(n, 40);
mkdirSync('assets/sfx-phone', { recursive: true });
// Packed as AAC (about a seventh of the size). Every AAC frame can be jumped to, and the index sits at the front of the file.
// PHONE_WAV=1 writes the unpacked file instead, should a phone ever play these late.
const WAV = !!process.env.PHONE_WAV;
rmSync('assets/sfx-phone/all.wav', { force: true }); rmSync('assets/sfx-phone/all.m4a', { force: true });
if (WAV) writeFileSync('assets/sfx-phone/all.wav', Buffer.concat([head, ...parts]));
else {
  const made = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'wav', '-i', '-', '-c:a', 'aac', '-b:a', '72k', '-movflags', '+faststart', 'assets/sfx-phone/all.m4a'], { input: Buffer.concat([head, ...parts]), maxBuffer: 1e8 });
  if (made.status) throw new Error(String(made.stderr));
}
const speakers = readFileSync('src/audio/speakers.ts', 'utf8');
writeFileSync('src/audio/speakers.ts', speakers.replace(/sfx-phone\/all\.\w+'/, `sfx-phone/all.${WAV ? 'wav' : 'm4a'}'`));
writeFileSync('src/audio/all.generated.ts', `// Written by scripts/make-phone-sounds.mjs. Do not edit by hand.
/** Where each sound starts in the joined file and how long it lasts, in seconds. */
export const AT: Record<string, [number, number]> = ${JSON.stringify(at)};
/** Nothing but silence from here to the end. */
export const QUIET = ${quiet.toFixed(3)};
`);
console.log(files.length, 'sounds,', (statSync(`assets/sfx-phone/all.${WAV ? 'wav' : 'm4a'}`).size / 1e6).toFixed(1), 'MB');
