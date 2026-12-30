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

/** A mound of broken earth, lit green from the cracks: something is under it. */
export async function grave(out) {
  let seed = 11;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tones = ['#1a110b', '#2a1b11', '#3b2718', '#523722', '#6d4b2e'];
  // Rocks from the back row to the front, each a lump with a lit top, a side and a dark foot.
  let rocks = '';
  for (let row = 0; row < 4; row++) {
    const n = [4, 6, 8, 9][row], wide = [150, 235, 315, 380][row], y = [66, 92, 120, 146][row];
    for (let i = 0; i < n; i++) {
      const x = 256 + ((i + 0.5) / n - 0.5) * 2 * (wide / 1.72) + (r() - 0.5) * 16, s = 24 + r() * 17, up = y - (1 - Math.abs(x - 256) / 230) * 14 + r() * 9;
      const p = Array.from({ length: 7 }, (_, k) => { const a = (k / 7) * Math.PI * 2 - 1.6 + (r() - 0.5) * 0.5, d = s * (0.78 + r() * 0.35); return [x + Math.cos(a) * d * 1.2, up + Math.sin(a) * d * 0.82]; });
      const c = [x + (r() - 0.5) * 10, up - s * 0.1], poly = (pts, f) => `<polygon points="${pts.map((q) => q.map((v) => v.toFixed(1)).join()).join(' ')}" fill="${f}"/>`;
      rocks += `<polygon points="${p.map((q) => q.map((v) => v.toFixed(1)).join()).join(' ')}" fill="${tones[1]}" stroke="#0b0705" stroke-width="5" stroke-linejoin="round"/>`;
      p.forEach((q, k) => { const next = p[(k + 1) % 7], high = -((q[1] + next[1]) / 2 - c[1]) / s, left = -((q[0] + next[0]) / 2 - c[0]) / s; rocks += poly([c, q, next], tones[Math.max(0, Math.min(4, Math.round(1.7 + high * 2.2 + left * 0.8 + (r() - 0.5))))]); });
    }
  }
  const crack = 'M118 142l38-21 26 12 31-34 28 17 21-43 25 41 34-13 24 32 33-9 31 20M213 99l-9-23M262 73l7-26M321 101l17-21M182 133l-6 20M345 133l9 19';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="190"><defs><filter id="b" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="9"/></filter><radialGradient id="g"><stop offset="0" stop-color="#6dff4a" stop-opacity=".55"/><stop offset="1" stop-color="#3fd02a" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="256" cy="112" rx="250" ry="76" fill="url(#g)"/>${rocks}<path d="${crack}" fill="none" stroke="#4dff2e" stroke-width="15" filter="url(#b)"/><path d="${crack}" fill="none" stroke="#0c1a06" stroke-width="9" stroke-linejoin="bevel"/><path d="${crack}" fill="none" stroke="#7dff4c" stroke-width="4.5" stroke-linejoin="bevel"/><path d="${crack}" fill="none" stroke="#e9ffc4" stroke-width="1.6" stroke-linejoin="bevel"/></svg>`;
  await sharp(Buffer.from(svg)).webp({ quality: 92 }).toFile(out);
}

/** The same ground glowing in the color of the side that holds it. */
export async function heldGround(from, side, out) {
  const { data, info } = await sharp(from).removeAlpha().resize(1500).raw().toBuffer({ resolveWithObject: true });
  const [r, g, b] = side === 'blue' ? [40, 120, 255] : [255, 52, 30];
  let sum = 0;
  for (let i = 0; i < data.length; i += 3) sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
  const lift = 74 / (sum / (data.length / 3));
  for (let i = 0; i < data.length; i += 3) {
    const l = Math.min(1.5, ((data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) * lift) / 128);
    const white = Math.max(0, l - 1) * 200;
    data[i] = Math.min(255, data[i] * 0.36 + (r * l + white) * 0.6); data[i + 1] = Math.min(255, data[i + 1] * 0.36 + (g * l + white) * 0.6); data[i + 2] = Math.min(255, data[i + 2] * 0.36 + (b * l + white) * 0.6);
  }
  await sharp(data, { raw: info }).jpeg({ quality: 80 }).toFile(out);
}

/** The frame of a sheet with the most in it, as a picture. */
export async function fullestFrame(sheet, out) {
  const { width, height } = await sharp(sheet).metadata();
  const f = [320, 256].find((n) => width % n === 0 && height % n === 0) ?? height;
  let best = [0, 0, 0];
  for (let y = 0; y < height; y += f) for (let x = 0; x < width; x += f) {
    const { channels } = await sharp(await sharp(sheet).ensureAlpha().extract({ left: x, top: y, width: f, height: f }).png().toBuffer()).stats();
    if (channels[3].mean > best[0]) best = [channels[3].mean, x, y];
  }
  await sharp(await sharp(sheet).extract({ left: best[1], top: best[2], width: f, height: f }).trim().png().toBuffer()).resize(320, 320, { fit: 'contain', background: '#0000' }).webp({ quality: 90 }).toFile(out);
}

/** Our ground is painted blue in the art folder; the logo's green replaces it. The dirt between the lanes stays as it is. */
export async function logoGreen(from, width, lift = 1) {
  return recolor(from, width, (r, g, b) => {
    const top = Math.max(g, b), k = Math.min(1, Math.max(0, (top - r - 4) / 26)), light = Math.min(255, (top * 0.94 + 10) * lift);
    return [r + (light * (0.2 + 0.32 * (light / 255)) + Math.min(r, g) * 0.12 - r) * k, g + (light - g) * k, b + (light * 0.1 + Math.min(r, g) * 0.12 - b) * k];
  });
}
/** Ground nobody holds: the same grass, dry and dull. */
export async function dryGrass(from, width) {
  return recolor(from, width, (r, g, b) => {
    const k = Math.min(1, Math.max(0, (g - Math.max(r, b)) / 30)), l = g * 0.86 + r * 0.12;
    return [r + (l * 0.92 - r) * k, g + (l * 0.9 - g) * k, b + (l * 0.34 - b) * k];
  });
}
async function recolor(from, width, paint) {
  const { data, info } = await sharp(from).resize(width).raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += info.channels) paint(data[i], data[i + 1], data[i + 2]).forEach((v, c) => { data[i + c] = Math.max(0, Math.min(255, v)); });
  return sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });
}

/** A chiseled star: ten facets lit from the upper left, in a dark rim. */
export async function star(kind, out) {
  const at = (i, r) => { const a = (i / 10) * 2 * Math.PI - Math.PI / 2; return [100 + Math.cos(a) * r, 104 + Math.sin(a) * r]; };
  const ring = (big) => Array.from({ length: 10 }, (_, i) => at(i, i % 2 ? big * 0.46 : big));
  const shades = kind === 'full' ? ['#fff0a8', '#ffd24a', '#f0a81c', '#b86a0c', '#7a3c06'] : ['#4a4d4b', '#3a3d3b', '#2c2f2d', '#1f2220', '#141615'];
  const rim = ring(96).map((p) => p.join()).join(' '), pts = ring(80);
  let svg = `<polygon points="${rim}" fill="#0b0c0a" stroke="#0b0c0a" stroke-width="8" stroke-linejoin="round"/><polygon points="${ring(90).map((p) => p.join()).join(' ')}" fill="none" stroke="${kind === 'full' ? '#8a5a12' : '#565a57'}" stroke-width="3"/>`;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % 10], mid = Math.atan2((p[1] + q[1]) / 2 - 104, (p[0] + q[0]) / 2 - 100);
    // Each arm has a lit and a shaded side.
    const light = Math.cos(mid + (3 * Math.PI) / 4) * 0.9 + (i % 2 ? 0.55 : -0.55);
    svg += `<polygon points="100,104 ${p} ${q}" fill="${shades[Math.max(0, Math.min(4, Math.round(2 - light * 1.7)))]}" stroke="#0004" stroke-width="1"/>`;
  });
  if (kind === 'full') svg += '<path d="M62 78 l16 9 l-4 14 l13 10" fill="none" stroke="#5a2c04" stroke-width="3"/><path d="M128 132 l-9 -12 l6 -10" fill="none" stroke="#5a2c04" stroke-width="3"/><polygon points="100,26 106,62 100,70 94,62" fill="#fffbe0" opacity=".8"/>';
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">${svg}</svg>`)).resize(192).webp({ quality: 92 }).toFile(out);
}
