// Pictures made by script until the painted ones arrive. import-art.mjs calls these.
import sharp from 'sharp';

/** The first lawns had gold edges along every lane. This keeps the grass and drops the edges. */
export async function plainLawn(from, out) {
  const { data } = await sharp(from).removeAlpha().extract({ left: 300, top: 14, width: 60, height: 8 }).raw().toBuffer({ resolveWithObject: true });
  let gold = 0;
  for (let i = 0; i < data.length; i += 3) if (data[i] > 120 && data[i] > data[i + 2] * 1.6 && data[i] > data[i + 1]) gold++;
  let img = sharp(from).removeAlpha();
  if (gold > 100) {
    const rows = await Promise.all([0, 1, 2, 3, 4].map(async (k) => ({
      input: await sharp(from).removeAlpha().extract({ left: 0, top: k * 200 + 27, width: 1800, height: 140 }).resize(1800, 190, { fit: 'fill' }).png().toBuffer(),
      left: 0, top: k * 200 + 5,
    })));
    img = sharp(await sharp({ create: { width: 1800, height: 1000, channels: 3, background: '#0c0f0a' } }).composite(rows).png().toBuffer());
  }
  await img.jpeg({ quality: 86 }).toFile(out);
}

const BLADES = { green: ['#0b3d14', '#1d7a22', '#54c23a'], blue: ['#0a2a66', '#1c5fd0', '#6db4ff'], red: ['#4a0f0a', '#b02a1a', '#ff6a45'] };
/** A strip of separate grass blades rooted on the bottom edge that repeats sideways. */
export async function blades(color, out) {
  const [dark, mid, light] = BLADES[color];
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let svg = '';
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 74; i++) {
    const x = r() * 1024, tuft = 0.55 + 0.45 * Math.sin((x / 1024) * Math.PI * 10 + layer * 2);
    const h = (34 + r() * 62) * (0.55 + 0.6 * tuft), lean = (r() - 0.45) * 44, w = 5 + r() * 5;
    for (const dx of [-1024, 0, 1024]) {
      const a = x + dx;
      svg += `<path d="M${a - w} 130 Q${a - w * 0.4 + lean * 0.25} ${128 - h * 0.6} ${a + lean} ${128 - h} Q${a + w * 0.9 + lean * 0.3} ${128 - h * 0.5} ${a + w} 130Z" fill="${[dark, mid, light][layer === 0 ? 0 : r() < 0.7 ? 1 : 2]}" stroke="${dark}" stroke-width="1.6"/>`;
    }
  }
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="128">${svg}</svg>`)).png({ palette: true, quality: 95 }).toFile(out);
}

/** A soft slanted band of light, for wind passing over the grass. */
export async function gust(out) {
  await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="64"><defs><linearGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="256" height="64" fill="url(#g)"/></svg>')).png().toFile(out);
}

/** Cuts a picture of scattered pieces into a sheet of single pieces (4 across, 2 down) that can fly apart. */
export async function debris(from, out) {
  const { data, info } = await sharp(from).resize(512, 512, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const seen = new Int32Array(w * h);
  const found = [];
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || data[start * 4 + 3] < 60) continue;
    const id = found.length + 1, stack = [start];
    const box = { id, n: 0, x0: w, y0: h, x1: 0, y1: 0 };
    seen[start] = id;
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p / w) | 0;
      box.n++; box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y);
      for (const q of [x && p - 1, x < w - 1 && p + 1, y && p - w, y < h - 1 && p + w]) if (q && !seen[q] && data[q * 4 + 3] >= 60) { seen[q] = id; stack.push(q); }
    }
    found.push(box);
  }
  const best = found.sort((a, b) => b.n - a.n).slice(0, 8);
  const cells = await Promise.all(Array.from({ length: 8 }, async (_, i) => {
    const b = best[i % best.length], bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
    const px = Buffer.alloc(bw * bh * 4);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const p = (b.y0 + y) * w + b.x0 + x;
      if (seen[p] === b.id) data.copy(px, (y * bw + x) * 4, p * 4, p * 4 + 4);
    }
    const input = await sharp(px, { raw: { width: bw, height: bh, channels: 4 } }).resize(88, 88, { fit: 'contain', background: '#0000' }).png().toBuffer();
    return { input, left: (i % 4) * 96 + 4, top: (i >> 2) * 96 + 4 };
  }));
  await sharp({ create: { width: 384, height: 192, channels: 4, background: '#0000' } }).composite(cells).png().toFile(out);
}
