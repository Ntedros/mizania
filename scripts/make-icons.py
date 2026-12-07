"""Renders the home-screen icons from public/icon.svg. Run: python3 scripts/make-icons.py (needs Python Playwright)."""
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
src = (ROOT / "public/icon.svg").read_text()
mark = re.search(r'fill="#0e1116"/>(.*)</svg>', src, re.S).group(1)

def svg(size, rounded, scale):
    bg = '<rect width="64" height="64" rx="15" fill="#0e1116"/>' if rounded else '<rect width="64" height="64" fill="#0e1116"/>'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 64 64">{bg}'
            f'<g transform="translate(32 33) scale({scale}) translate(-32 -33)">{mark}</g></svg>')

jobs = [("icon-192.png", 192, True, 1), ("icon-512.png", 512, True, 1),
        ("maskable-512.png", 512, False, 0.72),  # inside Android's safe zone
        ("apple-touch-icon.png", 180, False, 0.86)]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    for name, size, rounded, scale in jobs:
        pg.set_viewport_size({"width": size, "height": size})
        pg.set_content(f"<style>*{{margin:0}}</style>{svg(size, rounded, scale)}")
        pg.screenshot(path=str(ROOT / "public/icons" / name), omit_background=True)
    b.close()
print("icons done")
