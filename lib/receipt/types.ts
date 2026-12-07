import { z } from "zod";

/** Shared by the AI reader, the review form and the database, so all three agree on what a receipt is. */

export const PAYMENT_METHODS = ["cash", "debit", "credit", "cheque", "e-transfer", "other"] as const;
export const PAYMENT_LABEL: Record<(typeof PAYMENT_METHODS)[number], string> = {
  cash: "Cash",
  debit: "Debit",
  credit: "Credit card",
  cheque: "Cheque",
  "e-transfer": "E-transfer",
  other: "Other",
};

const money = z.preprocess((v) => (v === "" || v == null ? null : typeof v === "string" ? Number(v.replace(/[$,\s]/g, "")) : v), z.number().finite().min(-100000).max(1000000).nullable());
const text = (max: number) => z.preprocess((v) => (typeof v === "string" ? v.trim() || null : v ?? null), z.string().max(max).nullable());

export const lineItem = z.object({
  description: z.string().trim().min(1).max(200),
  quantity: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().finite().min(-10000).max(100000).nullable()),
  unit_price: money,
  amount: money,
  category: text(60),
});
export type LineItem = z.infer<typeof lineItem>;

/** A GST/HST number: 9 digits, "RT", 4 digits. Stored as "123456789 RT0001". */
export const gstNumber = z.preprocess((v) => {
  if (v == null || v === "") return null;
  const s = String(v).toUpperCase().replace(/[\s-]/g, "");
  const m = s.match(/^(\d{9})RT(\d{4})$/);
  return m ? `${m[1]} RT${m[2]}` : s;
}, z.string().regex(/^\d{9} RT\d{4}$/, "Looks like 123456789 RT0001.").nullable());

export const receiptFields = z.object({
  vendor: text(120),
  supplier_gst_number: gstNumber,
  billed_to: text(120),
  vendor_address: text(200),
  receipt_date: z.preprocess((v) => (v === "" ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.").nullable()),
  receipt_number: text(60),
  payment_method: z.preprocess((v) => (v === "" ? null : v), z.enum(PAYMENT_METHODS).nullable()),
  card_last4: z.preprocess((v) => (v === "" || v == null ? null : String(v).replace(/\D/g, "").slice(-4) || null), z.string().regex(/^\d{4}$/).nullable()),
  subtotal: money,
  gst: money,
  pst: money,
  other_tax: money,
  tip: money,
  total: money,
  category: text(60),
  notes: text(1000),
  line_items: z.array(lineItem).max(150),
});
export type ReceiptFields = z.infer<typeof receiptFields>;

/** What the AI sends back: the fields, plus how sure it is and anything it couldn't read. */
export const aiRead = receiptFields.extend({
  confidence: z.enum(["high", "medium", "low"]),
  unreadable: z.array(z.string().max(120)).max(20).default([]),
  is_receipt: z.boolean(),
});
export type AiRead = z.infer<typeof aiRead>;

export type Receipt = ReceiptFields & {
  id: number;
  status: "reading" | "review" | "saved" | "failed";
  currency: string;
  ai_read: AiRead | null;
  ai_model: string | null;
  ai_ms: number | null;
  error: string | null;
  from_memory: string[];
  created_at: Date;
  updated_at: Date;
  saved_at: Date | null;
  has_image: boolean;
  image_mime: string | null;
};

export const EMPTY: ReceiptFields = {
  vendor: null,
  supplier_gst_number: null,
  billed_to: null,
  vendor_address: null,
  receipt_date: null,
  receipt_number: null,
  payment_method: null,
  card_last4: null,
  subtotal: null,
  gst: null,
  pst: null,
  other_tax: null,
  tip: null,
  total: null,
  category: null,
  notes: null,
  line_items: [],
};

/** Just the editable fields of a receipt row, for passing to the review form. */
export function pickFields(r: ReceiptFields): ReceiptFields {
  return Object.fromEntries((Object.keys(EMPTY) as (keyof ReceiptFields)[]).map((k) => [k, r[k]])) as ReceiptFields;
}
