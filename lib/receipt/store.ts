import "server-only";
import { sql } from "@/lib/db";
import type { AiRead, Receipt, ReceiptFields } from "./types";

const COLS = sql`r.id, r.status, r.vendor, r.vendor_address, r.receipt_date, r.receipt_number, r.payment_method, r.card_last4, r.currency,
  r.subtotal, r.gst, r.pst, r.other_tax, r.tip, r.total, r.category, r.notes, r.line_items, r.ai_read, r.ai_model, r.ai_ms, r.error,
  r.created_at, r.updated_at, r.saved_at, exists (select 1 from receipt_images i where i.receipt_id = r.id) as has_image`;

export type ListFilter = { from?: string; to?: string; category?: string; status?: "review" | "saved" | "failed" | "all"; q?: string };

export async function listReceipts(f: ListFilter = {}, limit = 500): Promise<Receipt[]> {
  const status = f.status && f.status !== "all" ? f.status : null;
  const q = f.q?.trim() ? `%${f.q.trim().toLowerCase()}%` : null;
  return sql<Receipt[]>`
    select ${COLS} from receipts r
    where (${f.from ?? null}::date is null or r.receipt_date >= ${f.from ?? null}::date)
      and (${f.to ?? null}::date is null or r.receipt_date <= ${f.to ?? null}::date)
      and (${f.category ?? null}::text is null or r.category = ${f.category ?? null})
      and (${status}::text is null or r.status = ${status})
      and r.status <> 'reading'
      and (${q}::text is null or lower(coalesce(r.vendor, '') || ' ' || coalesce(r.notes, '') || ' ' || coalesce(r.receipt_number, '')) like ${q})
    order by r.receipt_date desc nulls first, r.id desc
    limit ${limit}`;
}

export async function getReceipt(id: number): Promise<Receipt | null> {
  const [r] = await sql<Receipt[]>`select ${COLS} from receipts r where r.id = ${id}`;
  return r ?? null;
}

/** Same vendor, date and total as another receipt: probably scanned twice. */
export async function findDuplicate(f: Pick<ReceiptFields, "vendor" | "receipt_date" | "total">, excludeId: number) {
  if (!f.vendor || !f.receipt_date || f.total == null) return null;
  const [d] = await sql<{ id: number; vendor: string | null; receipt_date: string | null }[]>`
    select id, vendor, receipt_date from receipts
    where id <> ${excludeId} and status in ('review', 'saved') and lower(vendor) = lower(${f.vendor}) and receipt_date = ${f.receipt_date}::date and total = ${f.total}
    order by id limit 1`;
  return d ?? null;
}

export async function createReceipt(img: { bytes: Buffer; mime: string; width: number | null; height: number | null } | null): Promise<number> {
  return sql.begin(async (tx) => {
    const [r] = await tx<{ id: number }[]>`insert into receipts (status) values (${img ? "reading" : "review"}) returning id`;
    if (img) await tx`insert into receipt_images (receipt_id, mime, bytes, width, height) values (${r.id}, ${img.mime}, ${img.bytes}, ${img.width}, ${img.height})`;
    return r.id;
  });
}

const fieldsRow = (f: ReceiptFields) => ({
  vendor: f.vendor,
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

export async function storeRead(id: number, read: AiRead, model: string, ms: number) {
  const { confidence: _c, unreadable: _u, is_receipt, ...fields } = read;
  await sql`
    update receipts set ${sql(fieldsRow(fields))}, line_items = ${sql.json(fields.line_items)}, ai_read = ${sql.json(read)},
      ai_model = ${model}, ai_ms = ${ms}, status = 'review', error = ${is_receipt ? null : "This doesn't look like a receipt."}, updated_at = now()
    where id = ${id}`;
}

export async function storeFailure(id: number, error: string) {
  await sql`update receipts set status = 'failed', error = ${error}, updated_at = now() where id = ${id}`;
}

export async function saveFields(id: number, f: ReceiptFields, done: boolean) {
  const [r] = await sql<{ id: number }[]>`
    update receipts set ${sql(fieldsRow(f))}, line_items = ${sql.json(f.line_items)}, error = null,
      status = ${done ? "saved" : "review"}, saved_at = ${done ? sql`coalesce(saved_at, now())` : null}, updated_at = now()
    where id = ${id} returning id`;
  return Boolean(r);
}

export async function deleteReceipt(id: number) {
  await sql`delete from receipts where id = ${id}`;
}

export async function getImage(id: number) {
  const [i] = await sql<{ mime: string; bytes: Buffer }[]>`select mime, bytes from receipt_images where receipt_id = ${id}`;
  return i ?? null;
}

export async function getImageBase64(id: number) {
  const i = await getImage(id);
  return i ? { base64: Buffer.from(i.bytes).toString("base64"), mime: i.mime as "image/jpeg" | "image/png" | "image/webp" } : null;
}

export type MonthSummary = { receipts: number; spent: number; gst: number; pst: number; toReview: number; byCategory: { category: string; total: number; count: number }[] };

export async function monthSummary(from: string, to: string): Promise<MonthSummary> {
  const [t] = await sql<{ receipts: number; spent: number; gst: number; pst: number }[]>`
    select count(*)::int as receipts, coalesce(sum(total), 0)::float8 as spent, coalesce(sum(gst), 0)::float8 as gst, coalesce(sum(pst), 0)::float8 as pst
    from receipts where status = 'saved' and receipt_date between ${from}::date and ${to}::date`;
  const [rv] = await sql<{ n: number }[]>`select count(*)::int as n from receipts where status in ('review', 'failed')`;
  const byCategory = await sql<{ category: string; total: number; count: number }[]>`
    select coalesce(category, 'Uncategorized') as category, sum(total)::float8 as total, count(*)::int as count
    from receipts where status = 'saved' and receipt_date between ${from}::date and ${to}::date
    group by 1 order by 2 desc`;
  return { ...t, toReview: rv.n, byCategory };
}

export async function categoryNames() {
  const rows = await sql<{ name: string }[]>`select name from categories where active order by sort, name`;
  return rows.map((r) => r.name);
}
