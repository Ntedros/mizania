import ExcelJS from "exceljs";
import { PAYMENT_LABEL, type ReceiptFields } from "./types";
import { itcStatus } from "./checks";

/**
 * Builds the bookkeeping file. Three sheets:
 * Receipts (one row each), Items (one row per line item) and Summary (by month and category, as live formulas).
 */
export type ExportRow = ReceiptFields & { id: number };

const COLUMNS: { header: string; key: keyof ExportRow | "paid_by" | "itc"; width: number; money?: boolean }[] = [
  { header: "Date", key: "receipt_date", width: 12 },
  { header: "Vendor", key: "vendor", width: 28 },
  { header: "Supplier GST #", key: "supplier_gst_number", width: 18 },
  { header: "Category", key: "category", width: 22 },
  { header: "Receipt #", key: "receipt_number", width: 16 },
  { header: "Paid by", key: "paid_by", width: 13 },
  { header: "Card last 4", key: "card_last4", width: 11 },
  { header: "Subtotal", key: "subtotal", width: 12, money: true },
  { header: "GST", key: "gst", width: 10, money: true },
  { header: "PST", key: "pst", width: 10, money: true },
  { header: "Other tax", key: "other_tax", width: 11, money: true },
  { header: "Tip", key: "tip", width: 9, money: true },
  { header: "Total", key: "total", width: 12, money: true },
  { header: "GST claim", key: "itc", width: 11 },
  { header: "Billed to", key: "billed_to", width: 18 },
  { header: "Notes", key: "notes", width: 36 },
  { header: "Mizania #", key: "id", width: 10 },
];
const MONEY_FMT = '"$"#,##0.00;[Red]-"$"#,##0.00';
const colLetter = (i: number) => String.fromCharCode(65 + i);
const col = (key: string) => colLetter(COLUMNS.findIndex((c) => c.key === key));
const ITC_LABEL = { ok: "Ready", at_risk: "At risk", no_gst: "" } as const;
const itcLabel = (r: ExportRow) => ITC_LABEL[itcStatus(r).state] || null;

const rowValues = (r: ExportRow) =>
  COLUMNS.map((c) => {
    if (c.key === "paid_by") return r.payment_method ? PAYMENT_LABEL[r.payment_method] : null;
    if (c.key === "itc") return itcLabel(r);
    if (c.key === "receipt_date") return r.receipt_date ? new Date(`${r.receipt_date}T00:00:00Z`) : null;
    return (r[c.key as keyof ExportRow] as string | number | null) ?? null;
  });

export async function buildXlsx(rows: ExportRow[], title: string): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Mizania";
  wb.created = new Date();

  const ws = wb.addWorksheet("Receipts", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = COLUMNS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  for (const r of rows) ws.addRow(rowValues(r));
  const last = rows.length + 1;
  styleHeader(ws.getRow(1));
  ws.getColumn(1).numFmt = "yyyy-mm-dd";
  COLUMNS.forEach((c, i) => c.money && (ws.getColumn(i + 1).numFmt = MONEY_FMT));
  if (rows.length) {
    const t = ws.addRow([]);
    t.getCell(2).value = "Total";
    COLUMNS.forEach((c, i) => {
      if (c.money) t.getCell(i + 1).value = { formula: `SUM(${colLetter(i)}2:${colLetter(i)}${last})` };
    });
    t.font = { bold: true };
    t.border = { top: { style: "thin" } };
    ws.autoFilter = { from: "A1", to: `${colLetter(COLUMNS.length - 1)}${last}` };
  }

  const items = wb.addWorksheet("Items", { views: [{ state: "frozen", ySplit: 1 }] });
  items.columns = [
    { header: "Date", key: "d", width: 12 },
    { header: "Vendor", key: "v", width: 28 },
    { header: "Item", key: "i", width: 40 },
    { header: "Qty", key: "q", width: 8 },
    { header: "Each", key: "u", width: 11 },
    { header: "Amount", key: "a", width: 12 },
    { header: "Receipt category", key: "c", width: 22 },
    { header: "Mizania #", key: "id", width: 10 },
  ];
  for (const r of rows)
    for (const li of r.line_items)
      items.addRow([r.receipt_date ? new Date(`${r.receipt_date}T00:00:00Z`) : null, r.vendor, li.description, li.quantity, li.unit_price, li.amount, r.category, r.id]);
  styleHeader(items.getRow(1));
  items.getColumn(1).numFmt = "yyyy-mm-dd";
  items.getColumn(5).numFmt = MONEY_FMT;
  items.getColumn(6).numFmt = MONEY_FMT;

  // Summary uses SUMIFS on the Receipts sheet, so edits in Excel flow through.
  const sum = wb.addWorksheet("Summary");
  sum.getCell("A1").value = title;
  sum.getCell("A1").font = { bold: true, size: 14 };
  sum.getCell("A2").value = "GST is what you can usually claim back as input tax credits. \"At risk\" means the receipt is missing what the CRA asks for. Check with your accountant.";
  sum.getCell("A2").font = { italic: true, color: { argb: "FF5C6177" } };
  const R = `Receipts!$`;
  const rng = (col: string) => `${R}${col}$2:$${col}$${Math.max(2, last)}`;
  const dateR = rng(col("receipt_date"));
  let at = 4;
  sum.getRow(at).values = ["Month", "Receipts", "Spent", "GST", "PST", "GST at risk"];
  styleHeader(sum.getRow(at));
  const months = [...new Set(rows.map((r) => r.receipt_date?.slice(0, 7)).filter((m): m is string => Boolean(m)))].sort();
  for (const m of months) {
    at++;
    const start = `DATE(${m.slice(0, 4)},${Number(m.slice(5))},1)`;
    const end = `EOMONTH(${start},0)`;
    const cond = `${dateR},">="&${start},${dateR},"<="&${end}`;
    sum.getRow(at).values = [
      m,
      { formula: `COUNTIFS(${cond})` },
      { formula: `SUMIFS(${rng(col("total"))},${cond})` },
      { formula: `SUMIFS(${rng(col("gst"))},${cond})` },
      { formula: `SUMIFS(${rng(col("pst"))},${cond})` },
      { formula: `SUMIFS(${rng(col("gst"))},${cond},${rng(col("itc"))},"At risk")` },
    ] as ExcelJS.CellValue[];
  }
  at += 2;
  sum.getRow(at).values = ["Category", "Receipts", "Spent", "GST", "PST"];
  styleHeader(sum.getRow(at));
  const cats = [...new Set(rows.map((r) => r.category ?? "Uncategorized"))].sort();
  for (const c of cats) {
    at++;
    const crit = c === "Uncategorized" ? `""` : `"${c.replace(/"/g, '""')}"`;
    const cond = `${rng(col("category"))},${crit}`;
    sum.getRow(at).values = [c, { formula: `COUNTIFS(${cond})` }, { formula: `SUMIFS(${rng(col("total"))},${cond})` }, { formula: `SUMIFS(${rng(col("gst"))},${cond})` }, { formula: `SUMIFS(${rng(col("pst"))},${cond})` }] as ExcelJS.CellValue[];
  }
  sum.getColumn(1).width = 24;
  sum.getColumn(2).width = 10;
  sum.getColumn(6).width = 14;
  for (const c of [3, 4, 5, 6]) {
    sum.getColumn(c).width = 14;
    sum.getColumn(c).numFmt = MONEY_FMT;
  }

  return Buffer.from(await wb.xlsx.writeBuffer());
}

function styleHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2F2597" } };
  row.alignment = { vertical: "middle" };
  row.height = 20;
}

/** Spreadsheet apps run cells that start with = + - @ as formulas. Text cells get a leading quote so a vendor name can't. */
export function safeCell(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "number") return String(v);
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildCsv(rows: ExportRow[]): string {
  const head = COLUMNS.map((c) => c.header);
  const body = rows.map((r) =>
    COLUMNS.map((c) => {
      if (c.key === "paid_by") return safeCell(r.payment_method ? PAYMENT_LABEL[r.payment_method] : null);
      if (c.key === "itc") return safeCell(itcLabel(r));
      return safeCell(r[c.key as keyof ExportRow] as unknown);
    }).join(","),
  );
  return "﻿" + [head.join(","), ...body].join("\r\n") + "\r\n";
}

export function exportName(f: { from?: string; to?: string }, ext: string) {
  const span = f.from || f.to ? `${f.from ?? "start"}_to_${f.to ?? "today"}` : "all";
  return `mizania-receipts-${span}.${ext}`;
}

/** A safe file name for a receipt's photo inside the accountant package, sorted by date. */
export function packageFileName(r: { id: number; receipt_date: string | null; vendor: string | null }, ext: string) {
  const vendor = (r.vendor ?? "Unknown vendor").replace(/[^\p{L}\p{N} &.,'-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  return `${r.receipt_date ?? "no-date"} ${vendor} #${r.id}.${ext}`;
}
export const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
