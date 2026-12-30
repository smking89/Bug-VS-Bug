"""Skins for weapons and armor, made from the painted pieces: python3 scripts/make-gear-skins.py <art folder>
Every skin is one sheet per item. What its frames mean is in src/data/gear-skins.json: a loop, day and night, how hot it runs, or how far it has grown.
Each frame has room around the item for its light. Writes assets/art/gear-skins/ and src/gearskins.generated.ts."""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ART = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/art'
ITEMS = ['cannon', 'dagger', 'lance', 'scythe', 'helmet', 'shell', 'shield']
SIDE, ROOM, COLS = 168, 0.13, 4  # longest side of an item, room around it as a share of that, frames per row
DATA = {k: v for k, v in json.load(open(f'{ROOT}/src/data/gear-skins.json')).items() if 'art' not in v or os.path.exists(f'{ART}/gear/skins/{v["art"]}/cannon.png')}

def blur(a, r):
    n = int(3 * r) + 1; k = np.exp(-(np.arange(-n, n + 1) / r) ** 2 / 2); k /= k.sum(); a = np.asarray(a, 'f4')
    for ax in (0, 1): p = np.pad(a, [(n, n) if ax == i else (0, 0) for i in (0, 1)], mode='edge'); a = sum(c * np.take(p, range(q, q + a.shape[ax]), ax) for q, c in enumerate(k))
    return a
blur3 = lambda a, r: np.dstack([blur(a[..., i], r) for i in range(3)])
ss = lambda x, a=0., b=1.: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def ramp(t, stops): t = np.clip(t, 0, 1); return np.dstack([np.interp(t, [s[0] for s in stops], [s[1][i] for s in stops]) for i in range(3)])
def noise(seed, size, h, w):
    """Smooth noise that repeats after 256 pixels, so it can slide round without a seam."""
    n = np.random.default_rng(seed).normal(size=(256, 256)); f = np.fft.fft2(n)
    k = np.hypot(*np.meshgrid(np.fft.fftfreq(256), np.fft.fftfreq(256))); n = np.fft.ifft2(f * np.exp(-(k * size * 3) ** 2)).real
    return n / n.std(), lambda dx, dy: np.roll((n / n.std()), (int(round(dy)) % 256, int(round(dx)) % 256), (0, 1))[:h, :w]

def load(path):
    im = Image.open(path).convert('RGBA'); k = SIDE / max(im.size); size = (round(im.width * k), round(im.height * k)); p = round(SIDE * ROOM)
    im = im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')
    out = Image.new('RGBA', (size[0] + 2 * p, size[1] + 2 * p)); out.paste(im, (p, p)); a = np.asarray(out).astype('f4') / 255
    return a[..., :3], a[..., 3], size, p
def finish(rgb, al, light=None, reach=7, power=1.):
    """The item, with its own light spilling over it and past its edge."""
    if light is None: return np.dstack([np.clip(rgb, 0, 1), al])
    e = light * al[..., None]; near, far = blur3(e, reach * .45), blur3(e, reach)
    rgb = 1 - (1 - np.clip(rgb, 0, 1)) * (1 - np.clip(near * .55 * power, 0, 1))
    halo = np.clip((near * .9 + far * 1.9) * power, 0, 1); ha = np.clip(halo.max(-1), 0, .85) * (1 - al); col = halo / np.maximum(halo.max(-1, keepdims=True), 1e-4)
    a = al + ha
    return np.dstack([(rgb * al[..., None] + col * ha[..., None]) / np.maximum(a, 1e-4)[..., None], a])

def frames(skin, item):
    base, sample = f'{ART}/gear/{item}_3-metal.png', DATA[skin].get('art')
    rgb, al, size, p = load(f'{ART}/gear/skins/{sample}/{item}.png' if sample else base)
    metal, _, _, _ = load(base); h, w = al.shape; Y, X = np.mgrid[:h, :w] / SIDE
    g = metal @ np.array([.3, .59, .11]); inside = g[al > .5]; g = np.clip((g - np.percentile(inside, 3)) / (np.percentile(inside, 97) - np.percentile(inside, 3)), 0, 1)
    ink = ss(g, .02, .16)[..., None]  # the painted dark lines stay dark
    edge = np.clip(1 - blur((al > .5).astype('f4'), 2.2) * 1.0, 0, 1) * (al > .5) * 2
    loop = lambda n: [(i / n, 2 * np.pi * i / n) for i in range(n)]
    out = []
    if skin in ('frost', 'glass', 'jelly', 'dragon'): out = [finish(rgb, al)]
    if skin == 'gold':
        c = ramp(g ** .85, [(0, (.10, .04, .01)), (.3, (.50, .27, .04)), (.6, (.90, .62, .13)), (.85, (1, .87, .42)), (1, (1, .99, .86))]); out = [finish(c * (.35 + .65 * ink), al)]
    if skin == 'hive':
        r = .078; q = np.stack([X, Y]); best = np.full(X.shape, 9.)
        for ox, oy in ((0, 0), (r * 1.5, r * np.sqrt(3) / 2)):
            cx = (X - ox + r * 1.5) % (r * 3) - r * 1.5; cy = (Y - oy + r * np.sqrt(3) / 2) % (r * np.sqrt(3)) - r * np.sqrt(3) / 2
            best = np.minimum(best, np.maximum(np.abs(cy), np.abs(cx) * np.sqrt(3) / 2 + np.abs(cy) / 2) / (r * np.sqrt(3) / 2))
        deep = blur((al > .5).astype('f4'), 6) > .93  # never through the edge of the item
        hole = (1 - ss(best, .62, .72)) * blur(deep.astype('f4'), 1.2); rim = np.exp(-((best - .78) / .09) ** 2) * blur(deep.astype('f4'), 1.2)
        c = ramp(g ** .8, [(0, (.10, .045, 0)), (.4, (.62, .33, .03)), (.75, (.98, .70, .14)), (1, (1, .95, .62))]) * (.35 + .65 * ink)
        c = c * (1 - .45 * rim[..., None]) + np.array([1, .86, .45]) * (rim * (Y % .02 > -1) * .55 * g)[..., None]
        honey = np.array([1., .62, .08]); a = al * (1 - hole * .80); c = c * (1 - hole[..., None]) + honey * hole[..., None]; out = [finish(c, a)]
    if skin == 'neon':
        sat = rgb.max(-1) - rgb.min(-1); lit = rgb * ss(sat, .3, .6)[..., None]
        for night in (0, 1):
            for t, a in loop(4): b = (.75 + .25 * np.sin(a)); out.append(finish(rgb * (1 if not night else .9) + lit * (.25 * night), al, lit * b, 9 if night else 5, 2.6 if night else .5))
    if skin == 'lava':
        n1, m1 = noise(3, 13, h, w); _, m4 = noise(13, 6, h, w); _, m2 = noise(8, 6, h, w); _, m3 = noise(5, 15, h, w); crack = np.minimum(np.abs(m1(0, 0) + .35 * m4(0, 0)) * 1.5, np.abs(m4(0, 0)) * 2.6 + .12)
        open_ = np.clip((1 - ss(crack, .12, .5)) + ss(g, .72, 1) * .4, 0, 1) * (.3 + .7 * ink[..., 0])
        rock = ramp(g, [(0, (.02, .01, .01)), (.6, (.20, .10, .08)), (1, (.55, .33, .24))])
        for t, a in loop(12):
            flow = .56 + .17 * m2(-256 * t, 60 * np.sin(a)) + .13 * m3(0, 256 * t); heat = open_ * (.62 + .5 * np.clip(flow, 0, 1))
            hot = ramp(heat * np.clip(.25 + flow * 1.05, 0, 1.15), [(0, (.12, .01, 0)), (.3, (.75, .10, 0)), (.55, (1, .40, .02)), (.8, (1, .78, .16)), (1, (1, .98, .72))])
            c = rock * (1 - open_[..., None]) + hot * open_[..., None]; out.append(finish(c, al, hot * (open_ * np.clip(flow, .2, 1))[..., None] * 1., 7, 1.05))
    if skin == 'galaxy':
        _, m1 = noise(21, 16, h, w); _, m2 = noise(22, 11, h, w); rnd = np.random.default_rng(4); sky = np.zeros((256, 256))
        ys, xs = rnd.integers(0, 256, 70), rnd.integers(0, 256, 70); sky[ys, xs] = rnd.uniform(.5, 1, 70); wrap = np.tile(sky, (3, 3)); star = (blur(wrap, .7) * 5 + blur(wrap, 1.8) * 9)[256:512, 256:512]
        for t, a in loop(12):
            c1, c2 = m1(256 * t, 0), m2(-256 * t, 0); neb = ramp(.5 + .22 * c1 + .1 * c2, [(0, (.02, .02, .12)), (.35, (.13, .05, .42)), (.6, (.55, .10, .72)), (.8, (.15, .55, .95)), (1, (.75, .95, 1))])
            s = np.roll(star, (int(round(128 * 0)), int(round(256 * t))), (0, 1))[:h, :w] * (.75 + .25 * np.sin(a * 2 + X * 9))
            c = neb * (.30 + .95 * g[..., None]) * (.35 + .65 * ink); rim = np.array([.62, .75, 1]) * (edge * .55)[..., None]
            c = np.clip(c + rim, 0, 1); c = 1 - (1 - c) * (1 - np.clip(s, 0, 1)[..., None] * .95); out.append(finish(c, al, neb * ss(.5 + .22 * c1, .5, 1)[..., None] * .8, 6, .6))
    if skin == 'rage':
        _, m1 = noise(31, 7, h, w); _, m2 = noise(33, 9, h, w); vein = 1 - ss(np.abs(m1(0, 0)), .05, .34); steel = ramp(g, [(0, (.02, .015, .02)), (.55, (.19, .16, .19)), (1, (.62, .57, .60))])
        for lv in range(4):
            for t, a in loop(4):
                beat = .82 + .18 * np.sin(a) + .10 * m2(256 * t, 0) * (lv > 1); on = [.22, .55, .85, 1.][lv] * beat; wide = np.clip(vein + (lv / 3) * ss(g, .5, .95) * .8, 0, 1) * (.35 + .65 * ink[..., 0]); on = np.clip(on * wide, 0, 1)
                hot = ramp(on, [(0, (.10, 0, .01)), (.35, (.55, 0, .03)), (.7, (1, .10, .05)), (.92, (1, .42, .18)), (1, (1, .80, .55))]); k = np.clip(wide * [.7, .85, .95, 1][lv], 0, 1)[..., None]
                out.append(finish(steel * (1 - k) + hot * k, al, hot * (on)[..., None], 4 + lv * 1.7, [.15, .45, .8, 1.15][lv]))
    if skin == 'champion':
        R = [[(0, (.05, .03, .02)), (.5, (.33, .22, .15)), (1, (.68, .52, .40))], [(0, (.04, .05, .06)), (.5, (.42, .47, .54)), (.85, (.86, .91, .97)), (1, (1, 1, 1))], [(0, (.12, .04, 0)), (.4, (.70, .40, .05)), (.75, (1, .80, .25)), (1, (1, .99, .85))], [(0, (.02, .06, .16)), (.35, (.10, .48, .78)), (.65, (.55, .92, 1)), (1, (1, 1, 1))]]
        for lv in range(4):
            for t, a in loop(4):
                c = ramp(g ** .9, R[lv]) * (.35 + .65 * ink); d = (X * .8 + Y * .6) - (-.1 + 1.25 * t); shine = np.exp(-(d / .07) ** 2) * [0, .45, .7, .85][lv]
                c = 1 - (1 - np.clip(c, 0, 1)) * (1 - shine[..., None] * (.25 + .75 * g[..., None])); trim = np.array([[0, 0, 0], [0, 0, 0], [1, .55, .1], [1, .78, .25]][lv]) * (edge * [0, 0, .5, .9][lv])[..., None]
                out.append(finish(np.clip(c * (1 - np.clip(edge, 0, 1)[..., None] * (lv == 3) * .6) + trim, 0, 1), al, None if lv < 2 else (np.array([1, .7, .2]) if lv == 2 else np.array([.4, .85, 1])) * (ss(g, .55, 1) * (.55 + .25 * np.sin(a)))[..., None], 6, [0, 0, .45, .95][lv]))
    if skin == 'thunder':
        steel = ramp(g, [(0, (.01, .02, .05)), (.5, (.10, .16, .32)), (.85, (.38, .52, .80)), (1, (.85, .93, 1))]) * (.4 + .6 * ink)
        for i in range(12):
            rnd = np.random.default_rng(100 + i // 2 * 7 + {'cannon': 1, 'dagger': 2, 'lance': 3, 'scythe': 4, 'helmet': 5, 'shell': 6, 'shield': 7}[item] * 50); arc = np.zeros((h, w)); pts = np.argwhere(al > .8); n = len(pts)
            for _ in range(3 if i % 2 == 0 else 2):
                p0, p1 = pts[rnd.integers(n)], pts[rnd.integers(n)]; k = 9; path = np.linspace(p0, p1, k) + np.vstack([[0, 0], rnd.normal(0, SIDE * .045, (k - 2, 2)), [0, 0]])
                for q0, q1 in zip(path[:-1], path[1:]):
                    for f in np.linspace(0, 1, 26): y, x = q0 + (q1 - q0) * f; y, x = int(np.clip(y, 0, h - 1)), int(np.clip(x, 0, w - 1)); arc[y, x] = 1
            core = np.clip(blur(arc, .8) * 3.2, 0, 1) * (1 if i % 2 == 0 else .55); wide = np.clip(blur(arc, 3) * 5, 0, 1) * (1 if i % 2 == 0 else .5)
            light = (np.array([.35, .7, 1]) * wide[..., None] + core[..., None]); f = finish(1 - (1 - steel) * (1 - np.clip(light, 0, 1)), al, np.array([.3, .62, 1.]) * wide[..., None] + np.array([.25, .5, 1]) * (edge * .35)[..., None], 6, .9)
            # the arcs also jump past the edge
            a = np.maximum(f[..., 3], np.clip(core + wide * .5, 0, 1)); m = np.clip(core + wide * .5, 0, 1)[..., None] * (1 - al[..., None]); f = np.dstack([f[..., :3] * (1 - m) + np.array([.75, .92, 1]) * m, a]); out.append(f)
    return out, size, p

def make(job):
    skin, item = job; fs, size, p = frames(skin, item); h, w = fs[0].shape[:2]; cols = min(COLS, len(fs)); rows = -(-len(fs) // cols)
    sheet = Image.new('RGBA', (w * cols, h * rows))
    for i, f in enumerate(fs): sheet.paste(Image.fromarray((np.clip(f, 0, 1) * 255 + .5).astype('u1')), (i % cols * w, i // cols * h))
    path = f'{ROOT}/assets/art/gear-skins/{skin}-{item}.webp'; os.makedirs(os.path.dirname(path), exist_ok=True); sheet.save(path, quality=78, alpha_quality=80, method=6)
    return skin, item, len(fs), cols, round(h / w, 3), round(w / size[0], 3), os.path.getsize(path)
if __name__ == '__main__':
    jobs = [(s, i) for s in DATA for i in ITEMS]
    with ProcessPoolExecutor(4) as e: made = list(e.map(make, jobs))
    code = "// Written by scripts/make-gear-skins.py. Do not edit by hand.\nimport type { Strip } from './art';\n/** `tall`: a frame's height divided by its width. `wide`: its width divided by the item's own. */\nexport const GEAR_SKIN_ART: Record<string, Strip & { tall: number; wide: number }> = {\n"
    for s, i, n, c, tall, wide, _ in made: code += f"  '{s}-{i}': {{ sheet: require('../assets/art/gear-skins/{s}-{i}.webp'), frames: {n}, fps: 10, cols: {c}, tall: {tall}, wide: {wide} }},\n"
    open(f'{ROOT}/src/gearskins.generated.ts', 'w').write(code + '};\n')
    print(len(made), 'sheets', sum(m[-1] for m in made) // 1024, 'KB')
