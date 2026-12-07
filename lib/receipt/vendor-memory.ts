import type { ReceiptFields } from "./types";

/**
 * Vendor memory: after you save a receipt, Mizania remembers that vendor's category, payment card and
 * GST number. The next receipt from them gets those filled in, and the review screen says which ones.
 */
export type VendorRule = {
  vendor_key: string;
  vendor: string;
  category: string | null;
  payment_method: ReceiptFields["payment_method"];
  card_last4: string | null;
  supplier_gst_number: string | null;
  uses: number;
};

/** "Prairie Greens Wholesale Ltd." and "PRAIRIE GREENS WHOLESALE" are the same vendor. */
export function vendorKey(name: string | null | undefined): string | null {
  if (!name) return null;
  const k = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\b(the|inc|incorporated|ltd|limited|corp|corporation|co|company|llc)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return k.length >= 2 ? k : null;
}

export type MemoryField = "category" | "payment_method" | "card_last4" | "supplier_gst_number";

/**
 * Fills in from the vendor's rule. The category you chose before wins over the AI's guess,
 * because that's the point of remembering it. Everything else only fills blanks: what's printed on this receipt wins.
 */
export function applyRule<T extends Pick<ReceiptFields, MemoryField>>(f: T, rule: VendorRule | null): { fields: T; applied: MemoryField[] } {
  if (!rule) return { fields: f, applied: [] };
  const out = { ...f };
  const applied: MemoryField[] = [];
  if (rule.category && rule.category !== f.category) {
    out.category = rule.category;
    applied.push("category");
  }
  if (!f.supplier_gst_number && rule.supplier_gst_number) {
    out.supplier_gst_number = rule.supplier_gst_number;
    applied.push("supplier_gst_number");
  }
  if (!f.payment_method && rule.payment_method) {
    out.payment_method = rule.payment_method;
    applied.push("payment_method");
  }
  // Only borrow the card when it's the same kind of payment, so a cash receipt never gets a card number.
  if (!f.card_last4 && rule.card_last4 && out.payment_method === rule.payment_method && (out.payment_method === "credit" || out.payment_method === "debit")) {
    out.card_last4 = rule.card_last4;
    applied.push("card_last4");
  }
  return { fields: out, applied };
}

export const MEMORY_LABEL: Record<MemoryField, string> = { category: "category", payment_method: "how it was paid", card_last4: "card", supplier_gst_number: "GST number" };
