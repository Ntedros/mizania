import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { checkReceipt, itcStatus } from "@/lib/receipt/checks";
import { jsonFromText, parseRead } from "@/lib/receipt/extract";
import { buildCsv, buildXlsx, packageFileName, safeCell } from "@/lib/receipt/export";
import { analyze, priceTracker } from "@/lib/receipt/analysis";
import { sniffImage } from "@/lib/receipt/image";
import { laplacianVariance } from "@/lib/receipt/compress";
import { EMPTY, receiptFields, type ReceiptFields } from "@/lib/receipt/types";
import { CATEGORIES } from "@/lib/receipt/categories";
import { applyRule, vendorKey, type VendorRule } from "@/lib/receipt/vendor-memory";
import { demoList, demoReceipts, demoSummary } from "@/lib/demo/data";
import { monthRange, shiftMonth } from "@/lib/period";
import { signSession, verifySession, sameString } from "@/lib/session";
import { readIdToken } from "@/lib/google";
import { safeNext } from "@/lib/sign-in";

const ok: ReceiptFields = {
  ...EMPTY,
  vendor: "Northgate Restaurant Supply",
  supplier_gst_number: "729318840 RT0001",
  receipt_date: "2026-11-28",
  subtotal: 114.49,
  gst: 5.72,
  pst: 8.01,
  total: 128.22,
  category: "Packaging and takeout",
  payment_method: "credit",
  card_last4: "5532",
  line_items: [
    { description: "Containers", quantity: 1, unit_price: 48, amount: 48, category: null },
    { description: "Foil pans", quantity: 1, unit_price: 36.5, amount: 36.5, category: null },
    { description: "Napkins", quantity: 1, unit_price: 29.99, amount: 29.99, category: null },
  ],
};
const ctx = { today: "2026-12-06" };

describe("checks", () => {
  it("passes a clean receipt", () => {
    expect(checkReceipt(ok, ctx)).toEqual([]);
  });
  it("catches a total that doesn't add up", () => {
    const c = checkReceipt({ ...ok, total: 134.22 }, ctx);
    expect(c.some((x) => x.field === "total" && x.level === "warn")).toBe(true);
  });
  it("catches items that don't match the subtotal", () => {
    expect(checkReceipt({ ...ok, line_items: ok.line_items.slice(0, 2) }, ctx).some((x) => x.field === "line_items")).toBe(true);
  });
  it("flags GST over 5% and PST over 7%", () => {
    const c = checkReceipt({ ...ok, gst: 14.88, pst: 9.5, total: 138.87 }, ctx);
    expect(c.map((x) => x.field)).toEqual(expect.arrayContaining(["gst", "pst"]));
  });
  it("allows less tax than the full rate (exempt items)", () => {
    expect(checkReceipt({ ...ok, gst: 2.0, pst: 3.0, total: 119.49 }, ctx)).toEqual([]);
  });
  it("flags future and very old dates", () => {
    expect(checkReceipt({ ...ok, receipt_date: "2027-01-02" }, ctx)[0].level).toBe("error");
    expect(checkReceipt({ ...ok, receipt_date: "2025-06-01" }, ctx).some((x) => x.field === "receipt_date" && x.level === "warn")).toBe(true);
  });
  it("needs vendor, date, total and category", () => {
    expect(checkReceipt(EMPTY, ctx)).toHaveLength(1);
    const c = checkReceipt({ ...EMPTY, subtotal: 5 }, ctx);
    expect(c.filter((x) => x.level === "error").map((x) => x.field)).toEqual(["vendor", "receipt_date", "total"]);
    expect(c.some((x) => x.field === "category")).toBe(true);
  });
  it("mentions possible duplicates and refunds", () => {
    const c = checkReceipt({ ...ok, subtotal: -10, gst: null, pst: null, total: -10, line_items: [] }, { ...ctx, duplicateOf: { id: 9, vendor: "x", receipt_date: "2026-11-28" } });
    expect(c.some((x) => x.text.includes("#9"))).toBe(true);
    expect(c.some((x) => x.text.includes("refund"))).toBe(true);
  });
  it("tolerates a cent of rounding", () => {
    expect(checkReceipt({ ...ok, total: 128.23 }, ctx)).toEqual([]);
  });
});

describe("CRA proof for claiming GST back", () => {
  it("is fine under $100 without a GST number", () => {
    expect(itcStatus({ ...ok, supplier_gst_number: null, gst: 4, total: 89.6, line_items: [] }).state).toBe("ok");
  });
  it("needs the supplier's GST number from $100", () => {
    const s = itcStatus({ ...ok, supplier_gst_number: null });
    expect(s.state).toBe("at_risk");
    expect(s.field).toBe("supplier_gst_number");
  });
  it("needs your name, payment and items from $500", () => {
    const big = { ...ok, subtotal: 600, gst: 30, pst: 42, total: 672, line_items: [] };
    const s = itcStatus({ ...big, payment_method: null });
    expect(s.state).toBe("at_risk");
    expect(s.text).toContain("your business name, how it was paid, what you bought");
    expect(itcStatus({ ...big, billed_to: "Sample Bistro", line_items: ok.line_items }).state).toBe("ok");
  });
  it("doesn't matter when no GST was charged", () => {
    expect(itcStatus({ ...ok, gst: null, supplier_gst_number: null }).state).toBe("no_gst");
  });
  it("cleans up GST numbers", () => {
    expect(receiptFields.parse({ ...EMPTY, supplier_gst_number: "729318840rt0001" }).supplier_gst_number).toBe("729318840 RT0001");
    expect(receiptFields.parse({ ...EMPTY, supplier_gst_number: "72931 8840 RT 0001" }).supplier_gst_number).toBe("729318840 RT0001");
    expect(receiptFields.safeParse({ ...EMPTY, supplier_gst_number: "12345" }).success).toBe(false);
  });
});

describe("reading the AI's answer", () => {
  it("accepts a good answer", () => {
    const r = parseRead({ ...ok, is_receipt: true, confidence: "high", unreadable: [] });
    expect(r.total).toBe(128.22);
    expect(r.line_items).toHaveLength(3);
  });
  it("cleans money strings and keeps only 4 card digits", () => {
    const r = parseRead({ vendor: "A", total: "$1,204.50", card_last4: "4500 1234 5678 9012", is_receipt: true, confidence: "high", line_items: [] });
    expect(r.total).toBe(1204.5);
    expect(r.card_last4).toBe("9012");
  });
  it("drops bad line items and nulls bad fields instead of failing", () => {
    const r = parseRead({ vendor: "A", receipt_date: "Dec 5", total: 10, payment_method: "bitcoin", is_receipt: true, confidence: "high", line_items: [{ description: "" }, { description: "Eggs", amount: 5 }] });
    expect(r.line_items).toHaveLength(1);
    expect(r.receipt_date).toBeNull();
    expect(r.payment_method).toBeNull();
    expect(r.unreadable).toEqual(expect.arrayContaining(["receipt date", "payment method"]));
  });
  it("falls back to JSON written as text", () => {
    expect(jsonFromText('Here you go:\n```json\n{"vendor":"A","total":5}\n```')).toEqual({ vendor: "A", total: 5 });
    expect(jsonFromText('{"vendor":"B"}')).toEqual({ vendor: "B" });
    expect(jsonFromText("I can't read this.")).toBeNull();
  });
  it("handles an empty answer", () => {
    const r = parseRead({});
    expect(r.vendor).toBeNull();
    expect(r.line_items).toEqual([]);
  });
});

describe("form fields", () => {
  it("turns blank strings into nulls", () => {
    const r = receiptFields.parse({ ...EMPTY, vendor: "  ", total: "", receipt_date: "" });
    expect(r.vendor).toBeNull();
    expect(r.total).toBeNull();
  });
  it("rejects a full card number field that isn't 4 digits after cleaning", () => {
    expect(receiptFields.safeParse({ ...EMPTY, card_last4: "12" }).success).toBe(false);
  });
});

describe("exports", () => {
  const rows = [{ ...ok, id: 1 }, { ...ok, id: 2, vendor: "=HYPERLINK(\"x\")", category: null, receipt_date: "2026-12-01", notes: 'Said "rush", paid' }];
  it("guards CSV cells against formulas", () => {
    expect(safeCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(safeCell("@cmd")).toBe("'@cmd");
    expect(safeCell(-5)).toBe("-5");
    const csv = buildCsv(rows);
    expect(csv.startsWith("﻿Date,Vendor")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(`"Said ""rush"", paid"`);
    expect(csv).toContain("Credit card");
  });
  it("builds a workbook with three sheets and live totals", async () => {
    const buf = await buildXlsx(rows, "Test");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Receipts", "Items", "Summary"]);
    const ws = wb.getWorksheet("Receipts")!;
    expect(ws.getCell("B2").value).toBe("Northgate Restaurant Supply");
    expect(ws.getCell("C2").value).toBe("729318840 RT0001");
    expect(ws.getCell("M4").value).toMatchObject({ formula: "SUM(M2:M3)" });
    expect(ws.getCell("N2").value).toBe("Ready");
    expect(wb.getWorksheet("Items")!.rowCount).toBe(7);
    const sum = wb.getWorksheet("Summary")!;
    expect(String((sum.getCell("C5").value as { formula: string }).formula)).toContain("SUMIFS(Receipts!$M$2:$M$3");
    expect(String((sum.getCell("F5").value as { formula: string }).formula)).toContain(`Receipts!$N$2:$N$3,"At risk"`);
  });
});

describe("images", () => {
  it("knows JPEG, PNG and WebP by their bytes", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))).toBe("image/png");
    expect(sniffImage(new TextEncoder().encode("RIFF1234WEBPVP8 "))).toBe("image/webp");
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
  it("scores sharp edges higher than flat grey", () => {
    const w = 20;
    const flat = new Array(w * w).fill(128);
    const stripes = Array.from({ length: w * w }, (_, i) => (i % 2 ? 255 : 0));
    expect(laplacianVariance(flat, w, w)).toBe(0);
    expect(laplacianVariance(stripes, w, w)).toBeGreaterThan(1000);
  });
});

describe("demo data", () => {
  it("is valid, uses known categories, and its items add up", () => {
    for (const r of demoReceipts) {
      expect(receiptFields.safeParse(r).success).toBe(true);
      expect(CATEGORIES).toContain(r.category);
      const items = Math.round(r.line_items.reduce((s, i) => s + (i.amount ?? 0), 0) * 100) / 100;
      if (r.line_items.length > 1) expect(items).toBe(r.subtotal);
    }
  });
  it("has two receipts the checks should catch: a misread total and a missing GST number", () => {
    const caught = demoReceipts.filter((r) => checkReceipt(r, ctx).some((c) => c.level !== "info"));
    expect(caught.map((r) => r.vendor).sort()).toEqual(["Ace Appliance Repair", "Clearwater Cleaning Supply"]);
  });
  it("has a year of history behind the featured receipts", () => {
    const months = new Set(demoReceipts.map((r) => r.receipt_date!.slice(0, 7)));
    expect(months.size).toBe(12);
    expect(new Set(demoReceipts.map((r) => r.id)).size).toBe(demoReceipts.length);
  });
  it("sums the month", () => {
    const s = demoSummary("2026-11-01", "2026-11-30");
    expect(s.receipts).toBe(9);
    expect(s.spent).toBeGreaterThan(900);
  });
});

describe("helpers", () => {
  it("does month math without time zones", () => {
    expect(monthRange("2028-02")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
  it("signs and checks the session cookie", async () => {
    const t = await signSession({ uid: 7, bid: 3 });
    expect(await verifySession(t)).toEqual({ uid: 7, bid: 3 });
    expect(await verifySession(t + "x")).toBeNull();
    expect(await verifySession(t, Date.now() + 31 * 864e5)).toBeNull();
    expect(await verifySession(await signSession({ uid: null, bid: 1 }))).toEqual({ uid: null, bid: 1 });
    expect(sameString("1234", "1234")).toBe(true);
    expect(sameString("1234", "1235")).toBe(false);
  });
});

describe("vendor memory", () => {
  const rule: VendorRule = { vendor_key: "prairie greens wholesale", vendor: "Prairie Greens Wholesale", category: "Produce", payment_method: "debit", card_last4: "0921", supplier_gst_number: "781093355 RT0001", uses: 4 };
  it("matches the same vendor written differently", () => {
    expect(vendorKey("PRAIRIE GREENS WHOLESALE LTD.")).toBe("prairie greens wholesale");
    expect(vendorKey("Bean & Kettle Coffee Roasters Inc")).toBe(vendorKey("bean and kettle coffee roasters"));
    expect(vendorKey("  ")).toBeNull();
  });
  it("uses the remembered category over the AI's guess, and fills blanks", () => {
    const { fields, applied } = applyRule({ category: "Other", payment_method: null, card_last4: null, supplier_gst_number: null }, rule);
    expect(fields).toEqual({ category: "Produce", payment_method: "debit", card_last4: "0921", supplier_gst_number: "781093355 RT0001" });
    expect(applied).toEqual(["category", "supplier_gst_number", "payment_method", "card_last4"]);
  });
  it("never overwrites what's printed on the receipt", () => {
    const { fields } = applyRule({ category: "Produce", payment_method: "credit", card_last4: "5532", supplier_gst_number: "111111111 RT0001" }, rule);
    expect(fields.card_last4).toBe("5532");
    expect(fields.supplier_gst_number).toBe("111111111 RT0001");
  });
  it("doesn't put a card number on a cash receipt", () => {
    const { fields } = applyRule({ category: null, payment_method: "cash", card_last4: null, supplier_gst_number: null }, rule);
    expect(fields.card_last4).toBeNull();
  });
});

describe("reports", () => {
  const a = analyze(demoList({ status: "saved" }), "2026-12");
  it("covers twelve months ending at the chosen month", () => {
    expect(a.months.map((m) => m.month)).toEqual(["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(a.spent).toBe(Math.round(a.months.reduce((s, m) => s + m.spent, 0) * 100) / 100);
  });
  it("splits GST by quarter into ready and at risk", () => {
    const q4 = a.byQuarter.find((q) => q.quarter === "2026 Q4")!;
    expect(q4.gstAtRisk).toBe(9);
    expect(q4.gstReady).toBe(Math.round((q4.gst - 9) * 100) / 100);
    expect(a.atRisk.map((r) => r.vendor)).toEqual(["Ace Appliance Repair"]);
  });
  it("tracks rising item prices and what they cost", () => {
    const onions = a.prices.items.find((t) => t.item === "Yellow onions 50 lb")!;
    expect(onions.first).toBe(22);
    expect(onions.last).toBe(28.5);
    expect(onions.changePct).toBeCloseTo(29.55, 1);
    expect(onions.extra).toBeGreaterThan(50);
    expect(a.prices.extraTotal).toBeGreaterThan(onions.extra);
  });
  it("ignores items bought only once, or only within one month", () => {
    const t = priceTracker([{ ...ok, id: 1, receipt_date: "2026-01-02" }, { ...ok, id: 2, receipt_date: "2026-01-20", line_items: [{ ...ok.line_items[0], unit_price: 60, amount: 60 }] }]);
    expect(t.items).toEqual([]);
  });
});

describe("accountant package", () => {
  it("names files by date, vendor and number, safely", () => {
    expect(packageFileName({ id: 7, receipt_date: "2026-03-18", vendor: "Kitchen Depot / Equipment: <Main>" }, "pdf")).toBe("2026-03-18 Kitchen Depot Equipment Main #7.pdf");
    expect(packageFileName({ id: 8, receipt_date: null, vendor: null }, "jpg")).toBe("no-date Unknown vendor #8.jpg");
  });
  it("knows a PDF by its bytes", () => {
    expect(sniffImage(new TextEncoder().encode("%PDF-1.7\n"))).toBe("application/pdf");
  });
});

describe("sign-in", () => {
  it("turns away cookies from before accounts, which have no business in them", async () => {
    // Sign an old-style body ({ exp } only) with the real secret, the way the PIN-only version did.
    const secret = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32 ? process.env.SESSION_SECRET : "dev-only-secret-dev-only-secret-dev-only";
    const body = Buffer.from(JSON.stringify({ exp: Date.now() + 864e5 })).toString("base64url");
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = Buffer.from(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body))).toString("base64url");
    expect(await verifySession(`${body}.${sig}`)).toBeNull();
  });

  const token = (claims: Record<string, unknown>) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y`;
  const good = { iss: "https://accounts.google.com", aud: "client-1", exp: Math.floor(Date.now() / 1000) + 600, sub: "123", email: "Owner@Example.com", email_verified: true, name: "Owner" };

  it("reads a good Google ID token", () => {
    expect(readIdToken(token(good), "client-1")).toEqual({ sub: "123", email: "owner@example.com", name: "Owner" });
  });
  it("rejects tokens for another app, from elsewhere, expired or unverified", () => {
    expect(() => readIdToken(token(good), "client-2")).toThrow();
    expect(() => readIdToken(token({ ...good, iss: "https://evil.example" }), "client-1")).toThrow();
    expect(() => readIdToken(token({ ...good, exp: 1 }), "client-1")).toThrow();
    expect(() => readIdToken(token({ ...good, email_verified: false }), "client-1")).toThrow();
    expect(() => readIdToken(undefined, "client-1")).toThrow();
  });
  it("only sends people to pages inside Mizania after sign-in", () => {
    expect(safeNext("/app/receipts")).toBe("/app/receipts");
    expect(safeNext("//evil.example")).toBe("/app");
    expect(safeNext("/\\evil.example")).toBe("/app");
    expect(safeNext("https://evil.example")).toBe("/app");
    expect(safeNext(null)).toBe("/app");
  });
});
