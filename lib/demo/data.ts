import featured from "./receipts.json";
import history from "./history.json";
import { round2 } from "@/lib/utils";
import { gstAtRisk } from "@/lib/receipt/checks";
import type { ListFilter, MonthSummary } from "@/lib/receipt/store";
import type { Receipt } from "@/lib/receipt/types";

/**
 * Sample receipts for the public demo. Every vendor is made up. The photos in public/demo-receipts
 * are drawn from this same file, so what you see matches what was "read".
 * receipts.json holds the featured ones (101 has a faded total the AI misread, so the checks catch it).
 * history.json is a made-up year behind them, from scripts/make-demo-history.py, for the analysis page.
 */
type Money = number | null;
type Raw = {
  id: number;
  status: string;
  vendor: string;
  vendor_address: string;
  receipt_date: string;
  receipt_number: string;
  payment_method: string;
  card_last4: string | null;
  supplier_gst_number: string | null;
  billed_to: string | null;
  line_items: {
    description: string;
    quantity: number;
    unit_price: number;
    amount: number;
  }[];
  subtotal: number;
  gst: Money;
  pst: Money;
  other_tax: Money;
  tip: Money;
  total: number;
  printed_total?: number;
  category: string;
  notes: string | null;
  confidence: string;
  unreadable: string[];
  ai_ms: number;
};
const raw: Raw[] = [...(featured as Raw[]), ...(history as Raw[])].sort(
  (a, b) => b.receipt_date.localeCompare(a.receipt_date) || b.id - a.id,
);
const stamp = new Date("2026-12-06T15:00:00Z");

const seenBefore = new Set((history as Raw[]).map((r) => r.vendor));

export const DEMO_MONTH = "2026-12";

export const demoReceipts: Receipt[] = raw.map((r) => ({
  id: r.id,
  status: r.status as Receipt["status"],
  vendor: r.vendor,
  supplier_gst_number: r.supplier_gst_number,
  billed_to: r.billed_to,
  vendor_address: r.vendor_address,
  receipt_date: r.receipt_date,
  receipt_number: r.receipt_number,
  payment_method: r.payment_method as Receipt["payment_method"],
  card_last4: r.card_last4,
  currency: "CAD",
  subtotal: r.subtotal,
  gst: r.gst,
  pst: r.pst,
  other_tax: r.other_tax,
  tip: r.tip,
  total: r.total,
  category: r.category,
  notes: r.notes,
  line_items: r.line_items.map((i) => ({ ...i, category: null })),
  ai_read: null,
  ai_model: "claude-sonnet-5-5",
  ai_ms: r.ai_ms,
  error: null,
  // The featured receipts come from vendors seen before, so the demo shows vendor memory at work.
  from_memory: r.id >= 100 && seenBefore.has(r.vendor) ? ["category", ...(r.supplier_gst_number ? ["supplier_gst_number"] : [])] : [],
  created_at: stamp,
  updated_at: stamp,
  saved_at: r.status === "saved" ? stamp : null,
  has_image: true,
  image_mime: "image/jpeg",
}));

export const demoAi = (id: number) => {
  const r = raw.find((x) => x.id === id);
  return r
    ? {
        confidence: r.confidence as "high" | "medium" | "low",
        unreadable: r.unreadable,
        is_receipt: true,
      }
    : null;
};

export function demoList(f: ListFilter = {}) {
  const q = f.q?.toLowerCase();
  return demoReceipts.filter(
    (r) =>
      (!f.from || (r.receipt_date ?? "") >= f.from) &&
      (!f.to || (r.receipt_date ?? "") <= f.to) &&
      (!f.category || r.category === f.category) &&
      (!f.status || f.status === "all" || r.status === f.status) &&
      (!q ||
        `${r.vendor} ${r.notes ?? ""} ${r.receipt_number ?? ""}`
          .toLowerCase()
          .includes(q)),
  );
}

export function demoSummary(from: string, to: string): MonthSummary {
  const saved = demoList({ from, to, status: "saved" });
  const by = new Map<string, { total: number; count: number }>();
  for (const r of saved) {
    const k = r.category ?? "Uncategorized";
    const c = by.get(k) ?? { total: 0, count: 0 };
    by.set(k, { total: round2(c.total + (r.total ?? 0)), count: c.count + 1 });
  }
  return {
    receipts: saved.length,
    spent: round2(saved.reduce((s, r) => s + (r.total ?? 0), 0)),
    gst: round2(saved.reduce((s, r) => s + (r.gst ?? 0), 0)),
    pst: round2(saved.reduce((s, r) => s + (r.pst ?? 0), 0)),
    gstAtRisk: gstAtRisk(saved),
    toReview: demoReceipts.filter(
      (r) => r.status === "review" || r.status === "failed",
    ).length,
    byCategory: [...by]
      .map(([category, v]) => ({ category, ...v }))
      .sort((a, b) => b.total - a.total),
  };
}
