import { readFilter } from "@/lib/receipt/filter";
import { fileResponse } from "@/lib/receipt/export-response";
import { demoList } from "@/lib/demo/data";

/** The demo's download: same file as the real one, built from the sample receipts. */
export async function GET(req: Request) {
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const f = { ...readFilter(sp), status: "saved" as const };
  const rows = demoList(f).sort((a, b) => (a.receipt_date ?? "").localeCompare(b.receipt_date ?? "") || a.id - b.id);
  return fileResponse(rows, f, sp.format, (r) => `/demo-receipts/${r.id}.jpg`);
}
