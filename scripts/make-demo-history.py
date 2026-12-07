"""Writes lib/demo/history.json: a year of made-up receipts (Jan to Nov 2026) behind the featured ones,
so the demo's analysis page has trends to show. Prices creep up over the year, like real food costs.
Deterministic: same output every run. Then run make-demo-receipts.py to draw the photos."""
import json, random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
rnd = random.Random(2026)
r2 = lambda x: round(x + 1e-9, 2)

def price(start, end, month):  # month 1..12, straight-line rise with a little noise
    return r2(start + (end - start) * (month - 1) / 11)

GST_NO = {
    "Prairie Greens Wholesale": "781093355 RT0001", "Spice Route Market": "812775903 RT0001",
    "Northgate Restaurant Supply": "729318840 RT0001", "Bean & Kettle Coffee Roasters": "833901246 RT0001",
    "Westway Fuel": "866204718 RT0001", "Prairie Fibre Internet": "790026114 RT0001",
    "Kitchen Depot Equipment": "857340019 RT0001", "Clearwater Cleaning Supply": "804417262 RT0001",
    "Portage Hardware & Co": "745560127 RT0001",
}
ADDR = {
    "Prairie Greens Wholesale": "55 Higgins Ave, Winnipeg MB", "Red River Halal Meats": "702 Main St, Winnipeg MB",
    "Spice Route Market": "388 Ellice Ave, Winnipeg MB", "Northgate Restaurant Supply": "1420 Inkster Blvd, Winnipeg MB",
    "Bean & Kettle Coffee Roasters": "91 Albert St, Winnipeg MB", "Westway Fuel": "2250 Portage Ave, Winnipeg MB",
    "Prairie Fibre Internet": "PO Box 4410, Winnipeg MB", "Kitchen Depot Equipment": "1650 Wall St, Winnipeg MB",
    "Ace Appliance Repair": "Winnipeg MB", "Clearwater Cleaning Supply": "1180 Notre Dame Ave, Winnipeg MB",
    "Portage Hardware & Co": "610 Portage Ave, Winnipeg MB",
}
CAT = {
    "Prairie Greens Wholesale": "Produce", "Red River Halal Meats": "Meat and seafood", "Spice Route Market": "Dry goods and spices",
    "Northgate Restaurant Supply": "Packaging and takeout", "Bean & Kettle Coffee Roasters": "Drinks", "Westway Fuel": "Fuel and delivery",
    "Prairie Fibre Internet": "Software and phone", "Kitchen Depot Equipment": "Kitchen equipment", "Ace Appliance Repair": "Repairs and maintenance",
    "Clearwater Cleaning Supply": "Cleaning and supplies", "Portage Hardware & Co": "Repairs and maintenance",
}

out, nid = [], 1

def add(vendor, date, items, tax="none", pay="debit", notes=None, gst_no=True, billed_to=None, number=None):
    global nid
    items = [{"description": d, "quantity": q, "unit_price": u, "amount": r2(q * u)} for d, q, u in items]
    sub = r2(sum(i["amount"] for i in items))
    gst = pst = None
    if tax == "gst+pst": gst, pst = r2(sub * 0.05), r2(sub * 0.07)
    if tax == "gst": gst = r2(sub * 0.05)
    total = r2(sub + (gst or 0) + (pst or 0))
    if tax == "included":  # fuel: the pump price includes GST
        total = sub; gst = r2(total * 5 / 105); sub = r2(total - gst)
    card = {"debit": "0921", "credit": "5532"}.get(pay)
    out.append({
        "id": nid, "status": "saved", "vendor": vendor, "vendor_address": ADDR[vendor], "receipt_date": date,
        "receipt_number": number or f"{vendor[:2].upper()}-{rnd.randint(10000, 99999)}", "payment_method": pay, "card_last4": card,
        "supplier_gst_number": GST_NO.get(vendor) if gst_no else None, "billed_to": billed_to,
        "line_items": items, "subtotal": sub, "gst": gst, "pst": pst, "other_tax": None, "tip": None, "total": total,
        "category": CAT[vendor], "notes": notes, "confidence": "high", "unreadable": [], "ai_ms": rnd.randint(2600, 4600),
    })
    nid += 1

for m in range(1, 12):
    ym = f"2026-{m:02d}"
    last = 30 if m in (4, 6, 9, 11) else 28 if m == 2 else 31
    day = lambda lo, hi: f"{ym}-{rnd.randint(lo, min(hi, last)):02d}"
    if m == 11:  # November already has featured receipts from the 19th on; add the early part of the month
        add("Prairie Greens Wholesale", f"{ym}-05", [("Yellow onions 50 lb", 1, price(22.0, 28.5, m)), ("Roma tomatoes case", 1, price(29.5, 34.0, m)), ("Cilantro bunch", 12, price(0.75, 0.85, m))])
        add("Red River Halal Meats", f"{ym}-06", [("Lamb shoulder (kg)", 7.5, price(13.49, 14.99, m)), ("Chicken thighs (kg)", 10, price(7.29, 7.89, m))], pay="cash")
        add("Prairie Fibre Internet", f"{ym}-01", [("Business internet and phone", 1, 89.60)], tax="gst+pst", pay="credit", number=f"ACCT 4471-{m:02d}")
        continue
    for lo, hi in ((2, 12), (15, 26)):
        add("Prairie Greens Wholesale", day(lo, hi), [
            ("Yellow onions 50 lb", 1, price(22.0, 28.5, m)), ("Roma tomatoes case", 1, price(29.5, 34.0, m)),
            ("Lemons 3 lb bag", rnd.choice([1, 2]), price(8.5, 9.75, m)), ("Cilantro bunch", rnd.choice([10, 12]), price(0.75, 0.85, m)),
        ] + ([("Green peppers 5 lb", 1, price(9.75, 11.25, m))] if rnd.random() < 0.6 else []))
    add("Red River Halal Meats", day(3, 27), [
        ("Lamb shoulder (kg)", rnd.choice([6.4, 7.1, 7.8, 8.2]), price(13.49, 14.99, m)), ("Beef cubes (kg)", rnd.choice([5, 6]), price(11.29, 12.49, m)),
        ("Chicken thighs (kg)", rnd.choice([8, 10]), price(7.29, 7.89, m)),
    ], pay="cash", notes="Weekend specials" if rnd.random() < 0.3 else None)
    if m % 2 == 1:
        add("Spice Route Market", day(5, 25), [("Berbere 2 kg", 1, price(34.0, 38.0, m)), ("Basmati rice 20 kg", 1, price(39.99, 42.99, m)), ("Red lentils 10 kg", 1, price(22.5, 24.5, m))])
    add("Northgate Restaurant Supply", day(8, 24), [("Takeout containers 32 oz (150)", 1, price(44.0, 48.0, m)), ("Foil pans half size (100)", 1, price(34.0, 36.5, m))]
        + ([("Dinner napkins case", 1, 29.99)] if rnd.random() < 0.5 else []), tax="gst+pst", pay="credit")
    add("Bean & Kettle Coffee Roasters", day(1, 20), [("House espresso beans 5 lb", 2, price(40.0, 44.0, m))])
    add("Westway Fuel", day(10, 28), [("Regular gas (L)", r2(rnd.uniform(35, 48)), round(1.25 + 0.012 * m, 3))], tax="included", pay="credit", number=f"TRX {rnd.randint(1000000, 9999999)}")
    add("Prairie Fibre Internet", f"{ym}-01", [("Business internet and phone", 1, 89.60)], tax="gst+pst", pay="credit", number=f"ACCT 4471-{m:02d}")
    if m in (2, 5, 8):
        add("Clearwater Cleaning Supply", day(4, 22), [("Kitchen degreaser 4L", 2, price(17.49, 18.99, m)), ("Food-safe sanitizer 4L", 1, price(20.99, 22.49, m)), ("Nitrile gloves box L", 2, price(11.99, 12.99, m))], tax="gst+pst", pay="credit")
    if m == 3:
        add("Kitchen Depot Equipment", "2026-03-18", [("Commercial blender 3.5 HP", 1, 649.00)], tax="gst+pst", pay="credit", billed_to="Sample Bistro", notes="Replaced the old blender")
    if m == 7:
        add("Portage Hardware & Co", "2026-07-09", [("Door closer", 1, 58.99), ("Screws assorted", 1, 7.49)], tax="gst+pst", pay="credit")
    if m == 10:
        # A repair invoice with no GST number on it: the CRA check should flag this one.
        add("Ace Appliance Repair", "2026-10-21", [("Cooler compressor repair", 1, 180.00)], tax="gst+pst", pay="debit", gst_no=False, notes="Walk-in cooler", number="1043")

# Early December, before the featured receipts: the monthly bill and a fill-up, so the demo's month shows GST.
add("Prairie Fibre Internet", "2026-12-01", [("Business internet and phone", 1, 89.60)], tax="gst+pst", pay="credit", number="ACCT 4471-12")
add("Westway Fuel", "2026-12-04", [("Regular gas (L)", 39.6, 1.398)], tax="included", pay="credit", number=f"TRX {rnd.randint(1000000, 9999999)}")

(ROOT / "lib/demo/history.json").write_text(json.dumps(out, indent=1))
print(len(out), "receipts")
