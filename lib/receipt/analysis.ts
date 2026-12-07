import { round2 } from "@/lib/utils";
import { shiftMonth } from "@/lib/period";
import { itcStatus } from "./checks";
import { vendorKey } from "./vendor-memory";
import type { Receipt } from "./types";

/**
 * Turns saved receipts into the numbers on the Reports page. Pure, so the demo and the real app
 * share it and it's easy to test. Pass saved receipts only.
 */
type Row = Pick<Receipt, "id" | "vendor" | "receipt_date" | "category" | "subtotal" | "gst" | "pst" | "total" | "line_items" | "supplier_gst_number" | "billed_to" | "payment_method">;

export type Analysis = ReturnType<typeof analyze>;

export function analyze(all: Row[], endMonth: string) {
  const startMonth = shiftMonth(endMonth, -11);
  const rows = all.filter((r) => r.receipt_date && r.receipt_date.slice(0, 7) >= startMonth && r.receipt_date.slice(0, 7) <= endMonth);
  const sum = (xs: Row[], k: "total" | "gst" | "pst") => round2(xs.reduce((s, r) => s + (r[k] ?? 0), 0));
  const atRisk = rows.filter((r) => itcStatus(r).state === "at_risk");

  const months = Array.from({ length: 12 }, (_, i) => {
    const m = shiftMonth(startMonth, i);
    const xs = rows.filter((r) => r.receipt_date!.startsWith(m));
    return { month: m, spent: sum(xs, "total"), gst: sum(xs, "gst"), count: xs.length };
  });

  // GST returns are usually filed by quarter for a small business.
  const quarters = new Map<string, Row[]>();
  for (const r of rows) {
    const [y, m] = r.receipt_date!.split("-").map(Number);
    const q = `${y} Q${Math.ceil(m / 3)}`;
    quarters.set(q, [...(quarters.get(q) ?? []), r]);
  }
  const byQuarter = [...quarters]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([quarter, xs]) => {
      const risky = xs.filter((r) => itcStatus(r).state === "at_risk");
      const gst = sum(xs, "gst");
      const risk = sum(risky, "gst");
      return { quarter, count: xs.length, spent: sum(xs, "total"), gst, gstAtRisk: risk, gstReady: round2(gst - risk), pst: sum(xs, "pst") };
    });

  const vendors = new Map<string, { vendor: string; total: number; count: number; last: string }>();
  for (const r of rows) {
    const k = vendorKey(r.vendor) ?? "unknown";
    const v = vendors.get(k) ?? { vendor: r.vendor ?? "Unknown vendor", total: 0, count: 0, last: "" };
    vendors.set(k, { vendor: v.vendor, total: round2(v.total + (r.total ?? 0)), count: v.count + 1, last: r.receipt_date! > v.last ? r.receipt_date! : v.last });
  }
  const topVendors = [...vendors.values()].sort((a, b) => b.total - a.total).slice(0, 8);

  const prev = shiftMonth(endMonth, -1);
  const cats = new Map<string, { now: number; before: number }>();
  for (const r of rows) {
    const m = r.receipt_date!.slice(0, 7);
    if (m !== endMonth && m !== prev) continue;
    const c = cats.get(r.category ?? "Uncategorized") ?? { now: 0, before: 0 };
    if (m === endMonth) c.now = round2(c.now + (r.total ?? 0));
    else c.before = round2(c.before + (r.total ?? 0));
    cats.set(r.category ?? "Uncategorized", c);
  }
  const categoryChange = [...cats].map(([category, c]) => ({ category, ...c, change: round2(c.now - c.before) })).sort((a, b) => b.now - a.now || b.before - a.before);

  return {
    startMonth,
    endMonth,
    prevMonth: prev,
    spent: sum(rows, "total"),
    gst: sum(rows, "gst"),
    gstAtRisk: sum(atRisk, "gst"),
    atRisk: atRisk.map((r) => ({ id: r.id, vendor: r.vendor, receipt_date: r.receipt_date, gst: r.gst, total: r.total, reason: itcStatus(r).text })),
    months,
    byQuarter,
    topVendors,
    categoryChange,
    prices: priceTracker(rows),
  };
}

/**
 * Item price tracker: the same item from the same vendor, bought in at least two different months.
 * "Extra cost" is what you paid above the first price you saw, across every purchase since: the cost of price rises.
 */
export function priceTracker(rows: Row[]) {
  const items = new Map<string, { item: string; vendor: string; points: { date: string; unit: number; qty: number }[] }>();
  for (const r of rows)
    for (const li of r.line_items) {
      const qty = li.quantity && li.quantity > 0 ? li.quantity : 1;
      const unit = li.unit_price ?? (li.amount != null ? li.amount / qty : null);
      if (unit == null || unit <= 0 || !r.receipt_date) continue;
      const k = `${vendorKey(r.vendor)}|${li.description.trim().toLowerCase().replace(/\s+/g, " ")}`;
      const it = items.get(k) ?? { item: li.description.trim(), vendor: r.vendor ?? "Unknown vendor", points: [] };
      it.points.push({ date: r.receipt_date, unit: round2(unit), qty });
      items.set(k, it);
    }
  const tracked = [...items.values()]
    .filter((it) => new Set(it.points.map((p) => p.date.slice(0, 7))).size >= 2)
    .map((it) => {
      const pts = it.points.sort((a, b) => a.date.localeCompare(b.date));
      const first = pts[0].unit;
      const last = pts[pts.length - 1].unit;
      const extra = round2(pts.reduce((s, p) => s + Math.max(0, p.unit - first) * p.qty, 0));
      return { item: it.item, vendor: it.vendor, first, last, firstDate: pts[0].date, lastDate: pts[pts.length - 1].date, changePct: round2(((last - first) / first) * 100), extra, buys: pts.length, points: pts };
    })
    .filter((t) => t.first !== t.last)
    .sort((a, b) => b.extra - a.extra || Math.abs(b.changePct) - Math.abs(a.changePct));
  return { items: tracked, extraTotal: round2(tracked.reduce((s, t) => s + t.extra, 0)) };
}
