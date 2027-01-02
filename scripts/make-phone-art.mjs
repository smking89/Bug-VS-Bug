// A lighter copy of the heaviest pictures for phones: bugs at 240 pixels a frame, and boards no larger than a
// screen. Phones read them through art.generated.native.ts and coats.generated.native.ts; browsers keep the full set.
// Run after import-art.mjs or import-coats.mjs: node scripts/make-phone-art.mjs
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import sharp from 'sharp';

const jobs = new Map(), out = (p) => p.replace('assets/art/', 'assets/art-phone/');
const BODIES = /assets\/art\/(units|enemies|hybrids|skins|guardians)\/|assets\/art\/coats\/[^/]+\/[^/]+_(death|idle|attack)/;
for (const name of ['art', 'coats']) {
  let text = readFileSync(`src/${name}.generated.ts`, 'utf8');
  for (const [, path, frames, cols] of text.matchAll(/sheet: require\('\.\.\/([^']+)'\), frames: (\d+), fps: [\d.]+(?:, cols: (\d+))?/g)) if (BODIES.test(path)) jobs.set(path, { cols: +(cols ?? frames), rows: Math.ceil(frames / (cols ?? frames)) });
  // Cards keep their size, so their words stay sharp; they are only packed tighter.
  for (const [, path] of text.matchAll(/'\.\.\/(assets\/art\/cards\/[^']+\.webp)'/g)) jobs.set(path, { card: true });
  for (const [, path] of text.matchAll(/'\.\.\/(assets\/art\/board\/[^']+\.jpg)'/g)) if (!/small|icon/.test(path)) jobs.set(path, { max: path.includes('background') ? 2400 : 1800 });
}
const done = new Set();
await Promise.all(Array.from({ length: 4 }, async () => {
  for (const [path, job] of jobs) {
    if (!jobs.delete(path)) continue;
    if (job.card) {
      const to = out(path);
      done.add(path);
      if (existsSync(to) && statSync(to).mtimeMs > statSync(path).mtimeMs) continue;
      mkdirSync(dirname(to), { recursive: true });
      await sharp(path).webp({ quality: 72, alphaQuality: 85, effort: 6 }).toFile(to);
      continue;
    }
    const { width, height } = await sharp(path).metadata();
    const w = job.max ? Math.min(width, job.max) : Math.round((width / job.cols) * 0.75) * job.cols;
    if (w >= width || (!job.max && width / job.cols < (path.includes('coats') ? 230 : 300))) continue;
    const h = job.max ? Math.round((height * w) / width) : Math.round((height / job.rows) * 0.75) * job.rows;
    const to = out(path);
    done.add(path);
    if (existsSync(to) && statSync(to).mtimeMs > statSync(path).mtimeMs) continue;
    mkdirSync(dirname(to), { recursive: true });
    const small = sharp(path).resize(w, h, { fit: 'fill', kernel: 'lanczos3' });
    await (job.max ? small.jpeg({ quality: 84, mozjpeg: true }) : small.webp({ quality: path.includes('coats') ? 62 : 72, alphaQuality: path.includes('coats') ? 40 : 90, effort: 5 })).toFile(to);
  }
}));
for (const name of ['art', 'coats']) {
  const text = readFileSync(`src/${name}.generated.ts`, 'utf8').replace(/'\.\.\/(assets\/art\/[^']+)'/g, (all, p) => (done.has(p) ? `'../${out(p)}'` : all));
  writeFileSync(`src/${name}.generated.native.ts`, text.replace('// Written by', '// The lighter pictures for phones, by scripts/make-phone-art.mjs.\n// Written by'));
}
console.log(done.size, 'pictures made lighter');
