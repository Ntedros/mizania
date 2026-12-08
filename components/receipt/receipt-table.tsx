import Link from "next/link";
import { Receipt as ReceiptIcon } from "lucide-react";
import { day, money } from "@/lib/utils";
import type { Receipt } from "@/lib/receipt/types";
import { StatusBadge } from "./status";

type Row = Pick<
  Receipt,
  | "id"
  | "status"
  | "vendor"
  | "receipt_date"
  | "category"
  | "gst"
  | "pst"
  | "total"
  | "payment_method"
>;

/** A table where there's room; a card list on narrow screens, or anywhere with compact (like a half-width column). */
export function ReceiptTable({
  rows,
  hrefBase,
  empty,
  compact = false,
}: {
  rows: Row[];
  hrefBase: string;
  empty?: React.ReactNode;
  compact?: boolean;
}) {
  if (!rows.length)
    return (
      <div className="rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center">
        <ReceiptIcon className="mx-auto h-8 w-8 text-slate-300" aria-hidden />
        <div className="mt-2 text-sm text-muted">
          {empty ?? "No receipts yet."}
        </div>
      </div>
    );
  return (
    <>
      {/* Phone: one card per receipt. */}
      <ul className={compact ? "space-y-2" : "space-y-2 lg:hidden"}>
        {rows.map((r) => (
          <li key={r.id}>
            <Link
              href={`${hrefBase}/${r.id}`}
              className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-card"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">
                  {r.vendor ?? "Unknown vendor"}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {day(r.receipt_date)} · {r.category ?? "No category"}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-semibold tabular">{money(r.total)}</p>
                <div className="mt-1">
                  <StatusBadge status={r.status} />
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {!compact && (
        <div
          className="hidden overflow-x-auto rounded-2xl border border-line bg-white shadow-card lg:block"
          tabIndex={0}
          role="region"
          aria-label="Receipts"
        >
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-slate-50/70 text-left text-xs font-medium text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium">Vendor</th>
                <th className="px-4 py-2.5 font-medium">Category</th>
                <th className="px-4 py-2.5 text-right font-medium">GST</th>
                <th className="px-4 py-2.5 text-right font-medium">PST</th>
                <th className="px-4 py-2.5 text-right font-medium">Total</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {day(r.receipt_date)}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`${hrefBase}/${r.id}`}
                      className="font-medium text-ink underline-offset-4 hover:text-brand-700 hover:underline"
                    >
                      {r.vendor ?? "Unknown vendor"}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {r.category ?? "–"}
                  </td>
                  <td className="px-4 py-3 text-right tabular text-slate-600">
                    {money(r.gst)}
                  </td>
                  <td className="px-4 py-3 text-right tabular text-slate-600">
                    {money(r.pst)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular">
                    {money(r.total)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
