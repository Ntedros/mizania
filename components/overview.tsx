import Link from "next/link";
import { Camera, ChevronLeft, ChevronRight } from "lucide-react";
import { ButtonLink, Card, PageHeader, Stat } from "@/components/ui";
import { money, round2 } from "@/lib/utils";
import { monthLabel, shiftMonth } from "@/lib/period";
import type { MonthSummary } from "@/lib/receipt/store";
import type { Receipt } from "@/lib/receipt/types";
import { ReceiptTable } from "./receipt/receipt-table";
import { InstallHint } from "./pwa";

/** Home screen for both the real app and the demo. */
export function Overview({ base, month, thisMonth, summary, toReview, recent }: { base: string; month: string; thisMonth: string; summary: MonthSummary; toReview: Receipt[]; recent: Receipt[] }) {
  const home = base || "/";
  const max = Math.max(1, ...summary.byCategory.map((c) => c.total));
  return (
    <>
      <PageHeader
        title="Your receipts"
        sub="Snap it, check it, save it. Your books stay ready for tax time."
        actions={
          <ButtonLink href={`${base}/scan`} size="lg">
            <Camera className="h-5 w-5" aria-hidden /> Scan a receipt
          </ButtonLink>
        }
      />

      <InstallHint />
      {toReview.length > 0 && (
        <section className="mb-8" aria-labelledby="review-h">
          <h2 id="review-h" className="mb-3 font-semibold">
            Waiting for you <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">{toReview.length}</span>
          </h2>
          <ReceiptTable rows={toReview} hrefBase={`${base}/receipts`} />
        </section>
      )}

      <section aria-labelledby="month-h">
        <div className="mb-3 flex items-center gap-2">
          <h2 id="month-h" className="font-semibold">
            {monthLabel(month)}
          </h2>
          <div className="ml-auto flex gap-1">
            <Link href={`${home}?month=${shiftMonth(month, -1)}`} aria-label="Previous month" className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-white hover:bg-slate-50">
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </Link>
            {month < thisMonth ? (
              <Link href={`${home}?month=${shiftMonth(month, 1)}`} aria-label="Next month" className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-white hover:bg-slate-50">
                <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            ) : (
              <span className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-slate-50 text-slate-300" aria-hidden>
                <ChevronRight className="h-4 w-4" />
              </span>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Spent" value={money(summary.spent)} sub={`${summary.receipts} saved receipt${summary.receipts === 1 ? "" : "s"}`} />
          <Stat
            label="GST you can claim back"
            value={money(round2(summary.gst - summary.gstAtRisk))}
            sub={summary.gstAtRisk > 0 ? <span className="font-medium text-amber-800">{money(summary.gstAtRisk)} more at risk: missing GST numbers</span> : "Input tax credits"}
          />
          <Stat label="PST paid" value={money(summary.pst)} sub="Manitoba RST" />
          <Stat label="To review" value={summary.toReview} sub={summary.toReview ? "Not in your books yet" : "All caught up"} />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Card className="p-5">
            <h3 className="mb-4 text-sm font-semibold">Where it went</h3>
            {summary.byCategory.length ? (
              <ul className="space-y-3">
                {summary.byCategory.map((c) => (
                  <li key={c.category} className="text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="truncate">{c.category}</span>
                      <span className="tabular font-medium">{money(c.total)}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-slate-100">
                      <div className="h-2 rounded-full bg-brand-600" style={{ width: `${Math.max(2, (c.total / max) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No saved receipts this month.</p>
            )}
          </Card>
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Latest saved</h3>
              <Link href={`${base}/receipts`} className="text-sm font-medium text-brand-700 hover:underline">
                See all
              </Link>
            </div>
            <ReceiptTable rows={recent} hrefBase={`${base}/receipts`} empty="Nothing saved this month yet." />
          </div>
        </div>
      </section>
    </>
  );
}
