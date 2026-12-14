import { PageHeader, ButtonLink } from "@/components/ui";
import { ReceiptTable } from "@/components/receipt/receipt-table";
import { Filters } from "@/components/receipt/filters";
import { CATEGORIES } from "@/lib/receipt/categories";
import { readFilter } from "@/lib/receipt/filter";
import { listReceipts } from "@/lib/receipt/store";
import { money } from "@/lib/utils";
import { requireSignedIn } from "@/lib/auth";

export const metadata = { title: "Receipts" };

export default async function ReceiptsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { bid } = await requireSignedIn();
  const sp = await searchParams;
  const f = readFilter(sp);
  const rows = await listReceipts(bid, f);
  const saved = rows.filter((r) => r.status === "saved");
  const total = saved.reduce((s, r) => s + (r.total ?? 0), 0);
  return (
    <>
      <PageHeader title="Receipts" sub={`${rows.length} shown · ${money(total)} saved`} actions={<ButtonLink href="/app/scan">Scan a receipt</ButtonLink>} />
      {sp.saved && (
        <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          Saved. It&apos;s in your books.
        </p>
      )}
      {sp.deleted && (
        <p role="status" className="mb-4 rounded-xl border border-line bg-white px-4 py-3 text-sm">
          Receipt deleted.
        </p>
      )}
      <Filters action="/app/receipts" f={f} categories={CATEGORIES} exportBase="/api/export" />
      <ReceiptTable rows={rows} hrefBase="/app/receipts" empty="No receipts match. Try clearing the filters." />
    </>
  );
}
