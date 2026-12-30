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
