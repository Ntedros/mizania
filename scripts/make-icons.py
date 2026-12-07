"""Draws the app icons (home screen, maskable, Apple touch) from the same shapes as public/icon.svg."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
INDIGO, SAFFRON, WHITE = (47, 37, 151), (245, 184, 46), (255, 255, 255)

def draw(size, maskable=False, rounded=True):
    s = 4  # draw big, then shrink, for smooth edges
    S = size * s
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    g = ImageDraw.Draw(im)
    if maskable or not rounded:
        g.rectangle([0, 0, S, S], fill=INDIGO)
    else:
        g.rounded_rectangle([0, 0, S - 1, S - 1], radius=S * 16 // 64, fill=INDIGO)
    k = 0.72 if maskable else 1.0  # keep the mark inside the maskable safe zone
    def p(x, y): return (S / 2 + (x - 32) * S / 64 * k, S / 2 + (y - 32) * S / 64 * k)
    zig = [p(20, 14), p(44, 14), p(44, 50), p(40, 47), p(36, 50), p(32, 47), p(28, 50), p(24, 47), p(20, 50)]
    g.polygon(zig, fill=WHITE)
    w = int(3.5 * S / 64 * k)
    for (x1, y1, x2) in [(25, 24, 39), (25, 31, 39), (25, 38, 33)]:
        a, b = p(x1, y1), p(x2, y1)
        g.line([a, b], fill=SAFFRON, width=w)
        for c in (a, b):
            g.ellipse([c[0] - w / 2, c[1] - w / 2, c[0] + w / 2, c[1] + w / 2], fill=SAFFRON)
    return im.resize((size, size), Image.LANCZOS)

OUT.mkdir(exist_ok=True)
draw(192).save(OUT / "icon-192.png")
draw(512).save(OUT / "icon-512.png")
draw(512, maskable=True).save(OUT / "maskable-512.png")
draw(180, rounded=False).convert("RGB").save(OUT / "apple-touch-icon.png")
print("ok")
