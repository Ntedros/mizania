import { round2 } from "@/lib/utils";
import type { ReceiptFields } from "./types";

/**
 * Plain checks on what was read, before anyone saves it. They don't block saving: they point at what to look at.
 * Manitoba: GST is 5% and PST (retail sales tax) is 7%. Many restaurant supplies, like most groceries, have neither.
 */
export const GST_RATE = 0.05;
export const PST_RATE = 0.07;

export type Check = { level: "error" | "warn" | "info"; field?: keyof ReceiptFields | "line_items"; text: string };

const near = (a: number, b: number, tol = 0.05) => Math.abs(a - b) <= tol;
const sum = (xs: (number | null)[]) => round2(xs.reduce<number>((s, x) => s + (x ?? 0), 0));

export function checkReceipt(r: ReceiptFields, ctx: { today: string; duplicateOf?: { id: number; vendor: string | null; receipt_date: string | null } | null }): Check[] {
  const out: Check[] = [];
  // A blank form gets one calm line, not a wall of red.
  if (!r.vendor && !r.receipt_date && r.total == null && r.subtotal == null)
    return [{ level: "info", text: "Fill in what's on the receipt: at least the vendor, date, total and category." }];
  if (!r.vendor) out.push({ level: "error", field: "vendor", text: "Who is it from? The vendor is missing." });
  if (!r.receipt_date) out.push({ level: "error", field: "receipt_date", text: "The date is missing." });
  if (r.total == null) out.push({ level: "error", field: "total", text: "The total is missing." });

  if (r.receipt_date) {
    if (r.receipt_date > ctx.today) out.push({ level: "error", field: "receipt_date", text: "The date is in the future. Check the year and month." });
    const days = (Date.parse(ctx.today) - Date.parse(r.receipt_date)) / 864e5;
    if (days > 365) out.push({ level: "warn", field: "receipt_date", text: "This receipt is over a year old. Check the date, or note why it's late." });
  }

  // Subtotal + taxes + tip should equal the total.
  if (r.total != null && r.subtotal != null) {
    const expect = sum([r.subtotal, r.gst, r.pst, r.other_tax, r.tip]);
    if (!near(expect, r.total, 0.06))
      out.push({ level: "warn", field: "total", text: `Subtotal, taxes and tip add up to $${expect.toFixed(2)}, but the total says $${r.total.toFixed(2)}. Check for a missed tax, discount or deposit.` });
  }

  // Line items should add up to the subtotal.
  const amounts = r.line_items.map((i) => i.amount).filter((x): x is number => x != null);
  if (amounts.length >= 2 && r.subtotal != null) {
    const items = sum(amounts);
    if (!near(items, r.subtotal, Math.max(0.06, r.subtotal * 0.002)))
      out.push({ level: "warn", field: "line_items", text: `The items add up to $${items.toFixed(2)}, but the subtotal is $${r.subtotal.toFixed(2)}. An item may be missing or misread.` });
  }

  // Taxes: they can be less than the full rate (some items are exempt), but not more.
  if (r.subtotal != null && r.subtotal > 0) {
    if (r.gst != null && r.gst > round2(r.subtotal * GST_RATE) + 0.05)
      out.push({ level: "warn", field: "gst", text: `GST of $${r.gst.toFixed(2)} is more than 5% of the subtotal. It may be HST from another province, or misread.` });
    if (r.pst != null && r.pst > round2(r.subtotal * PST_RATE) + 0.05)
      out.push({ level: "warn", field: "pst", text: `PST of $${r.pst.toFixed(2)} is more than 7% of the subtotal. Check it.` });
  }
  if (r.gst == null && r.pst == null && r.total != null && r.total > 0) out.push({ level: "info", field: "gst", text: "No tax found. That's normal for most groceries. If tax was charged, add it so you can claim the GST back." });

  if (r.total != null && r.total < 0) out.push({ level: "info", field: "total", text: "This looks like a refund or credit." });
  if ((r.payment_method === "credit" || r.payment_method === "debit") && !r.card_last4) out.push({ level: "info", field: "card_last4", text: "Add the last 4 digits of the card to match this against your statement." });
  if (!r.category) out.push({ level: "warn", field: "category", text: "Pick a category." });

  if (ctx.duplicateOf)
    out.push({ level: "warn", text: `This looks like a receipt you already saved (#${ctx.duplicateOf.id}, same vendor, date and total). Delete it if it's a duplicate.` });

  return out;
}

/** GST you can claim back as input tax credits, by month. */
export function claimableGst(rows: { receipt_date: string | null; gst: number | null }[]) {
  const by = new Map<string, number>();
  for (const r of rows) if (r.receipt_date && r.gst) by.set(r.receipt_date.slice(0, 7), round2((by.get(r.receipt_date.slice(0, 7)) ?? 0) + r.gst));
  return by;
}
