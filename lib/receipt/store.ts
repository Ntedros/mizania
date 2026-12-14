import "server-only";
import { sql } from "@/lib/db";
import type { AiRead, Receipt, ReceiptFields } from "./types";
import { gstAtRisk } from "./checks";
import type { FileMime } from "./image";
import { applyRule, vendorKey, type VendorRule } from "./vendor-memory";

const COLS = sql`r.id, r.status, r.vendor, r.supplier_gst_number, r.billed_to, r.vendor_address, r.receipt_date, r.receipt_number, r.payment_method, r.card_last4, r.currency,
  r.subtotal, r.gst, r.pst, r.other_tax, r.tip, r.total, r.category, r.notes, r.line_items, r.ai_read, r.ai_model, r.ai_ms, r.error, r.from_memory,
  r.created_at, r.updated_at, r.saved_at, exists (select 1 from receipt_images i where i.receipt_id = r.id) as has_image,
  (select i.mime from receipt_images i where i.receipt_id = r.id) as image_mime`;

export type ListFilter = { from?: string; to?: string; category?: string; status?: "review" | "saved" | "failed" | "all"; q?: string };

/** Every function here takes the business id (bid) first, and every query filters by it, so one business never sees another's books. */
export async function listReceipts(bid: number, f: ListFilter = {}, limit = 500): Promise<Receipt[]> {
  const status = f.status && f.status !== "all" ? f.status : null;
  const q = f.q?.trim() ? `%${f.q.trim().toLowerCase()}%` : null;
  return sql<Receipt[]>`
    select ${COLS} from receipts r
    where r.business_id = ${bid}
      and (${f.from ?? null}::date is null or r.receipt_date >= ${f.from ?? null}::date)
      and (${f.to ?? null}::date is null or r.receipt_date <= ${f.to ?? null}::date)
      and (${f.category ?? null}::text is null or r.category = ${f.category ?? null})
      and (${status}::text is null or r.status = ${status})
      and r.status <> 'reading'
      and (${q}::text is null or lower(coalesce(r.vendor, '') || ' ' || coalesce(r.notes, '') || ' ' || coalesce(r.receipt_number, '')) like ${q})
    order by r.receipt_date desc nulls first, r.id desc
    limit ${limit}`;
}

export async function getReceipt(bid: number, id: number): Promise<Receipt | null> {
  const [r] = await sql<Receipt[]>`select ${COLS} from receipts r where r.id = ${id} and r.business_id = ${bid}`;
  return r ?? null;
}

/** Same vendor, date and total as another receipt: probably scanned twice. */
export async function findDuplicate(bid: number, f: Pick<ReceiptFields, "vendor" | "receipt_date" | "total">, excludeId: number) {
  if (!f.vendor || !f.receipt_date || f.total == null) return null;
  const [d] = await sql<{ id: number; vendor: string | null; receipt_date: string | null }[]>`
    select id, vendor, receipt_date from receipts
    where business_id = ${bid} and id <> ${excludeId} and status in ('review', 'saved') and lower(vendor) = lower(${f.vendor}) and receipt_date = ${f.receipt_date}::date and total = ${f.total}
    order by id limit 1`;
  return d ?? null;
}

export async function createReceipt(bid: number, img: { bytes: Buffer; mime: string; width: number | null; height: number | null } | null): Promise<number> {
  return sql.begin(async (tx) => {
    const [r] = await tx<{ id: number }[]>`insert into receipts (business_id, status) values (${bid}, ${img ? "reading" : "review"}) returning id`;
    if (img) await tx`insert into receipt_images (receipt_id, mime, bytes, width, height) values (${r.id}, ${img.mime}, ${img.bytes}, ${img.width}, ${img.height})`;
    return r.id;
  });
}

const fieldsRow = (f: ReceiptFields) => ({
  vendor: f.vendor,
  supplier_gst_number: f.supplier_gst_number,
  billed_to: f.billed_to,
  vendor_address: f.vendor_address,
  receipt_date: f.receipt_date,
  receipt_number: f.receipt_number,
  payment_method: f.payment_method,
  card_last4: f.card_last4,
  subtotal: f.subtotal,
  gst: f.gst,
  pst: f.pst,
  other_tax: f.other_tax,
  tip: f.tip,
  total: f.total,
  category: f.category,
  notes: f.notes,
});

export async function storeRead(bid: number, id: number, read: AiRead, model: string, ms: number) {
  const { confidence: _c, unreadable: _u, is_receipt, ...aiFields } = read;
  const { fields, applied } = applyRule(aiFields, is_receipt ? await getRule(bid, aiFields.vendor) : null);
  await sql`
    update receipts set ${sql(fieldsRow(fields))}, from_memory = ${applied}, line_items = ${sql.json(fields.line_items)}, ai_read = ${sql.json(read)},
      ai_model = ${model}, ai_ms = ${ms}, status = 'review', error = ${is_receipt ? null : "This doesn't look like a receipt."}, updated_at = now()
    where id = ${id} and business_id = ${bid}`;
}

export async function storeFailure(bid: number, id: number, error: string) {
  await sql`update receipts set status = 'failed', error = ${error}, updated_at = now() where id = ${id} and business_id = ${bid}`;
}

export async function saveFields(bid: number, id: number, f: ReceiptFields, done: boolean) {
  if (!(await getReceipt(bid, id))) return false;
  if (done) await learnRule(bid, f);
  const [r] = await sql<{ id: number }[]>`
    update receipts set ${sql(fieldsRow(f))}, line_items = ${sql.json(f.line_items)}, error = null,
      status = ${done ? "saved" : "review"}, saved_at = ${done ? sql`coalesce(saved_at, now())` : null}, updated_at = now()
    where id = ${id} and business_id = ${bid} returning id`;
  return Boolean(r);
}

/** The review queue: receipts still waiting, oldest scan first. */
export async function reviewQueue(bid: number, excludeId?: number) {
  return sql<{ id: number }[]>`select id from receipts where business_id = ${bid} and status in ('review', 'failed') and id <> ${excludeId ?? 0} order by created_at, id`;
}

export async function deleteReceipt(bid: number, id: number) {
  await sql`delete from receipts where id = ${id} and business_id = ${bid}`;
}

export async function getImage(bid: number, id: number) {
  const [i] = await sql<{ mime: string; bytes: Buffer }[]>`
    select i.mime, i.bytes from receipt_images i join receipts r on r.id = i.receipt_id where i.receipt_id = ${id} and r.business_id = ${bid}`;
  return i ?? null;
}

export async function getImageBase64(bid: number, id: number) {
  const i = await getImage(bid, id);
  return i ? { base64: Buffer.from(i.bytes).toString("base64"), mime: i.mime as FileMime } : null;
}

export type MonthSummary = { receipts: number; spent: number; gst: number; pst: number; gstAtRisk: number; toReview: number; byCategory: { category: string; total: number; count: number }[] };

export async function monthSummary(bid: number, from: string, to: string): Promise<MonthSummary> {
  const [t] = await sql<{ receipts: number; spent: number; gst: number; pst: number }[]>`
    select count(*)::int as receipts, coalesce(sum(total), 0)::float8 as spent, coalesce(sum(gst), 0)::float8 as gst, coalesce(sum(pst), 0)::float8 as pst
    from receipts where business_id = ${bid} and status = 'saved' and receipt_date between ${from}::date and ${to}::date`;
  const [rv] = await sql<{ n: number }[]>`select count(*)::int as n from receipts where business_id = ${bid} and status in ('review', 'failed')`;
  const byCategory = await sql<{ category: string; total: number; count: number }[]>`
    select coalesce(category, 'Uncategorized') as category, sum(total)::float8 as total, count(*)::int as count
    from receipts where business_id = ${bid} and status = 'saved' and receipt_date between ${from}::date and ${to}::date
    group by 1 order by 2 desc`;
  const taxed = await sql<Pick<ReceiptFields, "gst" | "total" | "supplier_gst_number" | "billed_to" | "payment_method" | "line_items">[]>`
    select gst, total, supplier_gst_number, billed_to, payment_method, line_items from receipts
    where business_id = ${bid} and status = 'saved' and gst > 0 and receipt_date between ${from}::date and ${to}::date`;
  return { ...t, gstAtRisk: gstAtRisk(taxed), toReview: rv.n, byCategory };
}

/** Business-wide counts for the settings page. */
export async function recordCounts(bid: number) {
  const [r] = await sql<{ receipts: number; photos: number; mb: number }[]>`
    select count(r.id)::int as receipts, count(i.receipt_id)::int as photos,
      round(coalesce(sum(octet_length(i.bytes)), 0) / 1048576.0, 1)::float8 as mb
    from receipts r left join receipt_images i on i.receipt_id = r.id where r.business_id = ${bid}`;
  return r;
}

export async function categoryNames() {
  const rows = await sql<{ name: string }[]>`select name from categories where active order by sort, name`;
  return rows.map((r) => r.name);
}

export async function getRule(bid: number, vendor: string | null): Promise<VendorRule | null> {
  const key = vendorKey(vendor);
  if (!key) return null;
  const [r] = await sql<VendorRule[]>`select vendor_key, vendor, category, payment_method, card_last4, supplier_gst_number, uses from vendor_rules where business_id = ${bid} and vendor_key = ${key}`;
  return r ?? null;
}

/** Saving a receipt teaches Mizania about its vendor. The latest choice wins; blanks don't erase what it knew. */
async function learnRule(bid: number, f: ReceiptFields) {
  const key = vendorKey(f.vendor);
  if (!key || !f.vendor) return;
  const card = f.payment_method === "credit" || f.payment_method === "debit" ? f.card_last4 : null;
  await sql`
    insert into vendor_rules (business_id, vendor_key, vendor, category, payment_method, card_last4, supplier_gst_number, uses)
    values (${bid}, ${key}, ${f.vendor}, ${f.category}, ${f.payment_method}, ${card}, ${f.supplier_gst_number}, 1)
    on conflict (business_id, vendor_key) do update set
      vendor = excluded.vendor,
      category = coalesce(excluded.category, vendor_rules.category),
      payment_method = coalesce(excluded.payment_method, vendor_rules.payment_method),
      card_last4 = case when excluded.payment_method is not null then excluded.card_last4 else vendor_rules.card_last4 end,
      supplier_gst_number = coalesce(excluded.supplier_gst_number, vendor_rules.supplier_gst_number),
      uses = vendor_rules.uses + 1,
      updated_at = now()`;
}

export async function listRules(bid: number) {
  return sql<(VendorRule & { updated_at: Date })[]>`
    select vendor_key, vendor, category, payment_method, card_last4, supplier_gst_number, uses, updated_at from vendor_rules where business_id = ${bid} order by uses desc, vendor`;
}

export async function deleteRule(bid: number, key: string) {
  await sql`delete from vendor_rules where business_id = ${bid} and vendor_key = ${key}`;
}
