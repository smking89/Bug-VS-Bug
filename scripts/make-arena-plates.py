# koba (2027-01-02): no horned frames. Repaints the arena duel's own buttons, top bar, timer bar and pause
# button from the plain stone plates in assets/plates-src. Run: python3 scripts/make-arena-plates.py
from PIL import Image, ImageDraw
SRC, OUT, C = 'assets/plates-src/plate-%s.png', 'assets/arena/', 64
def plate(stone, w, h):
    s = Image.open(SRC % stone).convert('RGBA'); W, H = s.size; c = max(6, min(round(h * 0.28), round(w * 0.2), C))
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    cols = [(0, C, 0, c), (C, W - 2 * C, c, w - 2 * c), (W - C, C, w - c, c)]; rows = [(0, C, 0, c), (C, H - 2 * C, c, h - 2 * c), (H - C, C, h - c, c)]
    for sy, sh, dy, dh in rows:
        for sx, sw, dx, dw in cols:
            if dw > 0 and dh > 0: out.paste(s.crop((sx, sy, sx + sw, sy + sh)).resize((dw, dh), Image.LANCZOS), (dx, dy))
    return out
def save(im, name): im.save(OUT + name, 'WEBP', quality=90)
save(plate('emerald', 420, 140), 'btn-green.webp'); save(plate('black', 420, 140), 'btn-dark.webp')
sb = Image.new('RGBA', (720, 180), (0, 0, 0, 0))
for stone, x in (('emerald', 8), ('crimson', 420)): p = plate(stone, 292, 88); sb.alpha_composite(p, (x, 36))
sb.alpha_composite(plate('black', 148, 160), (286, 10)); save(sb, 'sb.webp')
save(plate('black', 544, 60), 'bar.webp')
p = plate('black', 120, 120); d = ImageDraw.Draw(p)
for x in (40, 66): d.rounded_rectangle((x, 34, x + 14, 86), 3, fill=(255, 216, 106, 255), outline=(90, 60, 10, 255))
save(p, 'pause.webp')
