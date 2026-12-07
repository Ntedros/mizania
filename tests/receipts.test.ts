import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { checkReceipt } from "@/lib/receipt/checks";
import { parseRead } from "@/lib/receipt/extract";
import { buildCsv, buildXlsx, safeCell } from "@/lib/receipt/export";
import { sniffImage } from "@/lib/receipt/image";
import { laplacianVariance } from "@/lib/receipt/compress";
import { EMPTY, receiptFields, type ReceiptFields } from "@/lib/receipt/types";
import { CATEGORIES } from "@/lib/receipt/categories";
import { demoReceipts, demoSummary } from "@/lib/demo/data";
import { monthRange, shiftMonth } from "@/lib/period";
import { signSession, verifySession, sameString } from "@/lib/session";

const ok: ReceiptFields = {
  ...EMPTY,
  vendor: "Northgate Restaurant Supply",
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
    expect(ws.getCell("L4").value).toMatchObject({ formula: "SUM(L2:L3)" });
    expect(wb.getWorksheet("Items")!.rowCount).toBe(7);
    const sum = wb.getWorksheet("Summary")!;
    expect(String((sum.getCell("C5").value as { formula: string }).formula)).toContain("SUMIFS(Receipts!$L$2:$L$3");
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
  it("has exactly one receipt the checks should catch", () => {
    const caught = demoReceipts.filter((r) => checkReceipt(r, ctx).some((c) => c.level !== "info"));
    expect(caught.map((r) => r.id)).toEqual([101]);
  });
  it("sums the month", () => {
    const s = demoSummary("2026-11-01", "2026-11-30");
    expect(s.receipts).toBe(6);
    expect(s.gst).toBe(10.39);
  });
});

describe("helpers", () => {
  it("does month math without time zones", () => {
    expect(monthRange("2028-02")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
  it("signs and checks the session cookie", async () => {
    const t = await signSession();
    expect(await verifySession(t)).toBe(true);
    expect(await verifySession(t + "x")).toBe(false);
    expect(await verifySession(t, Date.now() + 31 * 864e5)).toBe(false);
    expect(sameString("1234", "1234")).toBe(true);
    expect(sameString("1234", "1235")).toBe(false);
  });
});
