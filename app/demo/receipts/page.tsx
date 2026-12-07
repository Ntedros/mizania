import { PageHeader, ButtonLink } from "@/components/ui";
import { ReceiptTable } from "@/components/receipt/receipt-table";
import { Filters } from "@/components/receipt/filters";
import { CATEGORIES } from "@/lib/receipt/categories";
import { readFilter } from "@/lib/receipt/filter";
import { demoList } from "@/lib/demo/data";
import { money } from "@/lib/utils";

export const metadata = { title: "Receipts" };

export default async function DemoReceipts({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const f = readFilter(await searchParams);
  const rows = demoList(f);
  const total = rows.filter((r) => r.status === "saved").reduce((s, r) => s + (r.total ?? 0), 0);
  return (
    <>
      <PageHeader title="Receipts" sub={`${rows.length} shown · ${money(total)} saved`} actions={<ButtonLink href="/demo/scan">Scan a receipt</ButtonLink>} />
      <Filters action="/demo/receipts" f={f} categories={CATEGORIES} exportBase="/api/demo/export" />
      <ReceiptTable rows={rows} hrefBase="/demo/receipts" empty="No receipts match. Try clearing the filters." />
    </>
  );
}
