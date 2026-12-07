"""Draws the sample receipts for the public demo from lib/demo/receipts.json.
Every vendor is made up. Run: python3 scripts/make-demo-receipts.py"""
import json, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
W, PAD, LH = 560, 34, 30
PAY = {"cash": "CASH", "debit": "DEBIT", "credit": "VISA", "cheque": "CHEQUE"}

def money(x): return f"{x:,.2f}"

def lines(r):
    out = [("c", r["vendor"].upper(), "big")]
    for part in r["vendor_address"].split(", ", 1): out.append(("c", part, ""))
    if r.get("supplier_gst_number"): out.append(("c", "GST# " + r["supplier_gst_number"], "small"))
    if r.get("billed_to"): out.append(("l", "BILL TO: " + r["billed_to"].upper(), "small"))
    out.append(("rule",))
    y, m, d = r["receipt_date"].split("-")
    out.append(("lr", f"DATE {d}/{m}/{y}", f"#{r['receipt_number']}", ""))
    out.append(("rule",))
    for it in r["line_items"]:
        desc = it["description"]
        q = it["quantity"]
        if q and q != 1:
            qs = str(int(q)) if q == int(q) else f"{q:g}"
            out.append(("l", desc[:34], ""))
            out.append(("lr", f"  {qs} x {money(it['unit_price']) if it['unit_price'] >= 1 else it['unit_price']}", money(it["amount"]), ""))
        else:
            out.append(("lr", desc[:28], money(it["amount"]), ""))
    out.append(("rule",))
    out.append(("lr", "SUBTOTAL", money(r["subtotal"]), ""))
    if r["vendor"].startswith("Westway") and r["gst"]: out.append(("lr", "  GST INCLUDED", money(r["gst"]), ""))
    else:
        if r["gst"]: out.append(("lr", "GST 5%", money(r["gst"]), ""))
        if r["pst"]: out.append(("lr", "PST 7%", money(r["pst"]), ""))
    total = r.get("printed_total", r["total"])
    out.append(("lr", "TOTAL", f"${money(total)}", "faded" if r.get("printed_total") else "big"))
    out.append(("blank",))
    pay = PAY.get(r["payment_method"], "OTHER")
    out.append(("lr", pay + (f" ****{r['card_last4']}" if r["card_last4"] else ""), money(total), ""))
    if r["payment_method"] == "cash": out.append(("lr", "CHANGE", "0.00", ""))
    out.append(("blank",))
    out.append(("c", "THANK YOU!", ""))
    out.append(("c", "Keep this receipt for returns", "small"))
    return out

def draw(r, seed):
    rnd = random.Random(seed)
    f = ImageFont.truetype(MONO, 21); fb = ImageFont.truetype(BOLD, 25); fs = ImageFont.truetype(MONO, 17)
    ls = lines(r)
    H = PAD * 2 + sum(14 if x[0] == "rule" else LH for x in ls) + 20
    paper = Image.new("RGB", (W, H), (252, 251, 247))
    g = ImageDraw.Draw(paper)
    y = PAD
    for x in ls:
        kind = x[0]
        if kind == "rule":
            g.text((PAD, y - 8), "-" * 40, font=f, fill=(120, 120, 120)); y += 14; continue
        if kind == "blank": y += LH; continue
        style = x[-1]
        font = fb if style == "big" else fs if style == "small" else f
        ink = (200, 200, 195) if style == "faded" else (35, 35, 40)
        if kind == "c":
            tw = g.textlength(x[1], font=font); g.text(((W - tw) / 2, y), x[1], font=font, fill=ink)
        elif kind == "l":
            g.text((PAD, y), x[1], font=font, fill=ink)
        else:
            g.text((PAD, y), x[1], font=font, fill=ink)
            tw = g.textlength(x[2], font=font); g.text((W - PAD - tw, y), x[2], font=font, fill=ink)
        y += LH
    # Torn bottom edge.
    mask = Image.new("L", paper.size, 255); md = ImageDraw.Draw(mask)
    pts = [(0, H)] + [(i, H - rnd.randint(0, 9)) for i in range(0, W + 12, 12)] + [(W, H)]
    md.polygon(pts, fill=0)
    # Countertop background, slight tilt and shadow, like a phone photo.
    bg = Image.new("RGB", (W + 220, H + 220), (rnd.randint(70, 95), rnd.randint(62, 80), rnd.randint(55, 70)))
    noise = Image.effect_noise(bg.size, 18).convert("RGB")
    bg = Image.blend(bg, noise, 0.08)
    shadow = Image.new("L", bg.size, 0); ImageDraw.Draw(shadow).rectangle([118, 122, 118 + W, 122 + H], fill=110)
    shadow = shadow.filter(ImageFilter.GaussianBlur(10))
    bg.paste((20, 18, 16), (0, 0), shadow)
    bg.paste(paper, (110, 110), mask)
    angle = rnd.uniform(-2.2, 2.2)
    bg = bg.rotate(angle, resample=Image.BICUBIC, fillcolor=bg.getpixel((5, 5)))
    bg = bg.filter(ImageFilter.GaussianBlur(0.5))
    # Warm light from one side.
    light = Image.linear_gradient("L").rotate(90).resize(bg.size)
    bg = Image.composite(bg, Image.blend(bg, Image.new("RGB", bg.size, (255, 244, 225)), 0.12), light)
    return bg

def main():
    data = json.loads((ROOT / "lib/demo/receipts.json").read_text()) + json.loads((ROOT / "lib/demo/history.json").read_text())
    out = ROOT / "public/demo-receipts"; out.mkdir(parents=True, exist_ok=True)
    for i, r in enumerate(data):
        img = draw(r, i + 7)
        img.save(out / f"{r['id']}.jpg", quality=78, optimize=True, progressive=True)
    print(len(data), "photos")

if __name__ == "__main__":
    sys.exit(main())
