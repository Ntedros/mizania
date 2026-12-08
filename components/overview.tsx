import Link from "next/link";
import { Camera, ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui";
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
      {/* The month at a glance, on a dark card like a bank balance. */}
      <section aria-labelledby="month-h" className="relative overflow-hidden rounded-3xl bg-ink p-5 text-white shadow-pop sm:p-7">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-500/20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 right-1/3 h-56 w-56 rounded-full bg-gold-400/10 blur-3xl" />
        <div className="relative flex items-center gap-2">
          <h2 id="month-h" className="text-sm font-medium text-slate-300">
            {monthLabel(month)}
          </h2>
          <div className="ml-auto flex gap-1">
            <Link href={`${home}?month=${shiftMonth(month, -1)}`} aria-label="Previous month" className="grid h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </Link>
            {month < thisMonth ? (
              <Link href={`${home}?month=${shiftMonth(month, 1)}`} aria-label="Next month" className="grid h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
                <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            ) : (
              <span className="grid h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 place-items-center rounded-full bg-white/5 text-white/25" aria-hidden>
                <ChevronRight className="h-4 w-4" />
              </span>
            )}
          </div>
        </div>
        <p className="figure relative mt-3 text-[40px] font-semibold leading-none sm:text-5xl">{money(summary.spent)}</p>
        <p className="relative mt-2 text-sm text-slate-400">
          Spent across {summary.receipts} saved receipt{summary.receipts === 1 ? "" : "s"}
        </p>

        <dl className="relative mt-6 grid grid-cols-3 gap-px overflow-hidden rounded-2xl bg-white/10">
          <div className="bg-ink-800 p-3 sm:p-4">
            <dt className="text-xs text-slate-400">GST to claim</dt>
            <dd className="figure mt-1 text-lg font-semibold text-brand-300 sm:text-xl">{money(round2(summary.gst - summary.gstAtRisk))}</dd>
          </div>
          <div className="bg-ink-800 p-3 sm:p-4">
            <dt className="text-xs text-slate-400">GST at risk</dt>
            <dd className={`figure mt-1 text-lg font-semibold sm:text-xl ${summary.gstAtRisk > 0 ? "text-amber-300" : "text-white"}`}>{money(summary.gstAtRisk)}</dd>
          </div>
          <div className="bg-ink-800 p-3 sm:p-4">
            <dt className="text-xs text-slate-400">PST paid</dt>
            <dd className="figure mt-1 text-lg font-semibold sm:text-xl">{money(summary.pst)}</dd>
          </div>
        </dl>

        {/* On phones these are the quickest way in; from 768px the sidebar already has them. */}
        <div className="relative mt-5 flex gap-2 md:hidden">
          <Link href={`${base}/scan`} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 sm:flex-none text-sm font-semibold text-ink hover:bg-slate-100">
            <Camera className="h-4 w-4" aria-hidden /> <span>
              Scan<span className="hidden sm:inline"> a receipt</span>
            </span>
          </Link>
          <Link href={`${base}/receipts`} className="inline-flex h-11 flex-1 items-center justify-center rounded-full sm:flex-none bg-white/10 px-5 text-sm font-semibold text-white hover:bg-white/20">
            All receipts
          </Link>
          <Link href={`${base}/reports`} className="hidden h-11 items-center rounded-full sm:inline-flex bg-white/10 px-5 text-sm font-semibold text-white hover:bg-white/20">
            Reports
          </Link>
        </div>
      </section>

      <div className="mt-6">
        <InstallHint />
      </div>
      {toReview.length > 0 && (
        <section className="mb-8" aria-labelledby="review-h">
          <h2 id="review-h" className="mb-3 flex items-center gap-2 font-semibold">
            Waiting for you <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">{toReview.length}</span>
          </h2>
          <ReceiptTable rows={toReview} hrefBase={`${base}/receipts`} />
        </section>
      )}

      <section aria-label="This month in detail">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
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
                      <div className="h-2 rounded-full bg-ink" style={{ width: `${Math.max(2, (c.total / max) * 100)}%` }} />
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
            <ReceiptTable compact rows={recent} hrefBase={`${base}/receipts`} empty="Nothing saved this month yet." />
          </div>
        </div>
      </section>
    </>
  );
}
