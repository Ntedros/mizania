import { getSession } from "@/lib/auth";
import { readFilter } from "@/lib/receipt/filter";
import { listReceipts } from "@/lib/receipt/store";
import { fileResponse } from "@/lib/receipt/export-response";

export const runtime = "nodejs";

/** Saved receipts only: drafts aren't in the books yet. */
export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return new Response("Not signed in", { status: 401 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const f = { ...readFilter(sp), status: "saved" as const };
  const rows = (await listReceipts(s.bid, f, 20000)).sort((a, b) => (a.receipt_date ?? "").localeCompare(b.receipt_date ?? "") || a.id - b.id);
  return fileResponse(rows, f, sp.format, (r) => `/api/receipts/${r.id}/image`);
}
