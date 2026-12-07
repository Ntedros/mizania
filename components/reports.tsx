import Link from "next/link";
import { TriangleAlert, TrendingUp } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { cn, day, money } from "@/lib/utils";
import { monthLabel } from "@/lib/period";
import type { Analysis } from "@/lib/receipt/analysis";

const short = (ym: string) =>
  new Date(`${ym}-15T12:00:00Z`).toLocaleDateString("en-CA", {
    month: "short",
    timeZone: "UTC",
  });

/** The Reports page, shared by the real app and the demo. */
export function Reports({ a, base }: { a: Analysis; base: string }) {
  const span = `${monthLabel(a.startMonth)} to ${monthLabel(a.endMonth)}`;
  return (
    <>
      <PageHeader title="Reports" sub={`Saved receipts, ${span}.`} />
      <section aria-label="Twelve months at a glance" className="relative overflow-hidden rounded-3xl bg-ink p-5 text-white shadow-pop sm:p-7">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-500/20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 right-1/3 h-56 w-56 rounded-full bg-gold-400/10 blur-3xl" />
        <p className="relative text-sm font-medium text-slate-300">Spent in 12 months</p>
        <p className="figure relative mt-2 text-[40px] font-semibold leading-none sm:text-5xl">{money(a.spent)}</p>
        <p className="relative mt-2 text-sm text-slate-400">{a.months.reduce((s, m) => s + m.count, 0)} saved receipts</p>
        <dl className="relative mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-3">
          <div className="bg-ink-800 p-4">
            <dt className="text-xs text-slate-400">GST ready to claim</dt>
            <dd className="figure mt-1 text-xl font-semibold text-brand-300">{money(a.gst - a.gstAtRisk)}</dd>
          </div>
          <div className="bg-ink-800 p-4">
            <dt className="text-xs text-slate-400">GST at risk</dt>
            <dd className={`figure mt-1 text-xl font-semibold ${a.gstAtRisk > 0 ? "text-amber-300" : ""}`}>
              {money(a.gstAtRisk)}
              <span className="ml-2 text-xs font-normal text-slate-400">{a.atRisk.length ? `${a.atRisk.length} receipt${a.atRisk.length === 1 ? "" : "s"} to fix` : "nothing missing"}</span>
            </dd>
          </div>
          <div className="bg-ink-800 p-4">
            <dt className="text-xs text-slate-400">Paid extra from price rises</dt>
            <dd className="figure mt-1 text-xl font-semibold">
              {money(a.prices.extraTotal)}
              <span className="ml-2 text-xs font-normal text-slate-400">same items</span>
            </dd>
          </div>
        </dl>
      </section>

      <Card className="mt-6 p-5">
        <h2 className="font-semibold">Spending by month</h2>
        <MonthBars months={a.months} />
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium text-brand-700">
            Show as a table
          </summary>
          <table className="mt-2 w-full max-w-md text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="py-1 font-medium">Month</th>
                <th className="py-1 text-right font-medium">Receipts</th>
                <th className="py-1 text-right font-medium">Spent</th>
                <th className="py-1 text-right font-medium">GST</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {a.months.map((m) => (
                <tr key={m.month}>
                  <td className="py-1">{monthLabel(m.month)}</td>
                  <td className="py-1 text-right tabular">{m.count}</td>
                  <td className="py-1 text-right tabular">{money(m.spent)}</td>
                  <td className="py-1 text-right tabular">{money(m.gst)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold">GST for your returns</h2>
          <p className="mt-1 text-sm text-muted">
            The GST you paid, by quarter. “Ready” has what the CRA asks for.
            Check with your accountant before you file.
          </p>
          <div
            className="mt-3 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="GST by quarter"
          >
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted">
                <tr>
                  <th className="py-1.5 font-medium">Quarter</th>
                  <th className="py-1.5 text-right font-medium">Spent</th>
                  <th className="py-1.5 text-right font-medium">GST ready</th>
                  <th className="py-1.5 text-right font-medium">At risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {a.byQuarter.map((q) => (
                  <tr key={q.quarter}>
                    <td className="py-2 font-medium">{q.quarter}</td>
                    <td className="py-2 text-right tabular text-slate-600">
                      {money(q.spent)}
                    </td>
                    <td className="py-2 text-right font-semibold tabular">
                      {money(q.gstReady)}
                    </td>
                    <td
                      className={cn(
                        "py-2 text-right tabular",
                        q.gstAtRisk > 0
                          ? "font-medium text-amber-800"
                          : "text-slate-400",
                      )}
                    >
                      {q.gstAtRisk > 0 ? money(q.gstAtRisk) : "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {a.atRisk.length > 0 && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
              <p className="flex items-center gap-1.5 font-semibold">
                <TriangleAlert className="h-4 w-4" aria-hidden /> Fix these to
                claim their GST
              </p>
              <ul className="mt-1.5 space-y-1">
                {a.atRisk.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`${base}/receipts/${r.id}`}
                      className="font-medium underline underline-offset-2"
                    >
                      {r.vendor ?? "Unknown vendor"}
                    </Link>{" "}
                    · {day(r.receipt_date)} · {money(r.gst)} GST
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold">
            {monthLabel(a.endMonth)} vs {short(a.prevMonth)}
          </h2>
          <p className="mt-1 text-sm text-muted">
            By category. A month in progress will look lower.
          </p>
          <div
            className="mt-3 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Categories this month and last"
          >
            <table className="w-full text-sm [&_td+td]:whitespace-nowrap [&_td+td]:pl-3">
              <thead className="text-left text-xs text-muted">
                <tr>
                  <th className="py-1.5 font-medium">Category</th>
                  <th className="py-1.5 text-right font-medium">
                    {short(a.prevMonth)}
                  </th>
                  <th className="py-1.5 text-right font-medium">
                    {short(a.endMonth)}
                  </th>
                  <th className="py-1.5 text-right font-medium">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {a.categoryChange.map((c) => (
                  <tr key={c.category}>
                    <td className="py-2">{c.category}</td>
                    <td className="py-2 text-right tabular text-slate-600">
                      {money(c.before)}
                    </td>
                    <td className="py-2 text-right tabular">{money(c.now)}</td>
                    <td className="py-2 text-right tabular text-slate-700">
                      {c.change === 0
                        ? "–"
                        : `${c.change > 0 ? "+" : "−"}${money(Math.abs(c.change))}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold">
            <TrendingUp className="h-5 w-5 text-brand-700" aria-hidden /> Item
            prices
          </h2>
          <p className="text-sm text-muted">
            Same item, same vendor, bought in different months.
          </p>
        </div>
        {a.prices.items.length ? (
          <>
            {/* Phone: one line per item, the price change in words. */}
            <ul className="mt-3 divide-y divide-line sm:hidden">
              {a.prices.items.slice(0, 12).map((t) => (
                <li
                  key={`${t.vendor}|${t.item}`}
                  className="flex items-center gap-3 py-2.5 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{t.item}</p>
                    <p className="truncate text-xs text-muted">{t.vendor}</p>
                    <p className="mt-0.5 text-xs tabular text-slate-700">
                      {money(t.first)} →{" "}
                      <span className="font-semibold">{money(t.last)}</span> (
                      {t.changePct > 0 ? "+" : "−"}
                      {Math.abs(t.changePct).toFixed(1)}%)
                      {t.extra > 0 && <> · {money(t.extra)} extra</>}
                    </p>
                  </div>
                  <Sparkline values={t.points.map((p) => p.unit)} />
                </li>
              ))}
            </ul>
            <div
              className="mt-3 hidden overflow-x-auto sm:block"
              tabIndex={0}
              role="region"
              aria-label="Item prices"
            >
              <table className="w-full min-w-[640px] text-sm">
                <thead className="text-left text-xs text-muted">
                  <tr>
                    <th className="py-1.5 font-medium">Item</th>
                    <th className="py-1.5 font-medium">Trend</th>
                    <th className="py-1.5 text-right font-medium">First</th>
                    <th className="py-1.5 text-right font-medium">Latest</th>
                    <th className="py-1.5 text-right font-medium">Change</th>
                    <th className="py-1.5 text-right font-medium">
                      Paid extra
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {a.prices.items.slice(0, 12).map((t) => (
                    <tr key={`${t.vendor}|${t.item}`}>
                      <td className="py-2 pr-3">
                        <p className="font-medium">{t.item}</p>
                        <p className="text-xs text-muted">
                          {t.vendor} · {t.buys} buys
                        </p>
                      </td>
                      <td className="py-2 pr-3">
                        <Sparkline values={t.points.map((p) => p.unit)} />
                      </td>
                      <td className="py-2 text-right tabular text-slate-600">
                        {money(t.first)}
                      </td>
                      <td className="py-2 text-right font-medium tabular">
                        {money(t.last)}
                      </td>
                      <td className="py-2 text-right tabular">
                        {t.changePct > 0 ? "+" : "−"}
                        {Math.abs(t.changePct).toFixed(1)}%
                      </td>
                      <td className="py-2 text-right tabular">
                        {t.extra > 0 ? money(t.extra) : "–"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="mt-3 text-sm text-muted">
            Nothing yet. Once you&apos;ve saved the same item from the same
            vendor in two different months, its price shows here.
          </p>
        )}
      </Card>

      <Card className="mt-6 p-5">
        <h2 className="font-semibold">Top vendors</h2>
        <ul className="mt-3 space-y-3">
          {a.topVendors.map((v) => (
            <li key={v.vendor} className="text-sm">
              <div className="flex justify-between gap-3">
                <span className="truncate font-medium">{v.vendor}</span>
                <span className="shrink-0 tabular">
                  <span className="text-muted">
                    {v.count} receipt{v.count === 1 ? "" : "s"} ·{" "}
                  </span>
                  <span className="font-semibold">{money(v.total)}</span>
                </span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-slate-100">
                <div
                  className="h-2 rounded-full bg-ink"
                  style={{
                    width: `${Math.max(2, (v.total / (a.topVendors[0]?.total || 1)) * 100)}%`,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

/** Twelve thin bars, rounded at the top. Hover or tab to a bar for its numbers. The tallest and latest are labelled. */
function MonthBars({ months }: { months: Analysis["months"] }) {
  const max = Math.max(1, ...months.map((m) => m.spent));
  const peak = months.reduce(
    (p, m, i) => (m.spent > months[p].spent ? i : p),
    0,
  );
  return (
    <div className="mt-4">
      <div className="relative flex h-48 items-end gap-[2px] border-b border-line sm:gap-2">
        {months.map((m, i) => {
          const labelled = i === peak || i === months.length - 1;
          return (
            <div
              key={m.month}
              className="group relative flex h-full flex-1 items-end justify-center"
              tabIndex={0}
              aria-label={`${monthLabel(m.month)}: ${money(m.spent)} across ${m.count} receipts`}
            >
              <div
                className="w-full max-w-9 rounded-t-[4px] bg-ink transition-colors group-hover:bg-brand-600 group-focus:bg-brand-600"
                style={{
                  height: `${(m.spent / max) * 100}%`,
                  minHeight: m.spent > 0 ? 2 : 0,
                }}
              />
              {labelled && (
                <span
                  className="pointer-events-none absolute -translate-y-1 text-[11px] font-medium tabular text-slate-700"
                  style={{ bottom: `${(m.spent / max) * 100}%` }}
                >
                  {money(Math.round(m.spent)).replace(".00", "")}
                </span>
              )}
              <div
                role="tooltip"
                className="pointer-events-none absolute bottom-full z-10 mb-2 hidden w-max rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-pop group-hover:block group-focus:block"
              >
                <p className="font-semibold">{monthLabel(m.month)}</p>
                <p className="tabular">
                  {money(m.spent)} · {m.count} receipts
                </p>
                <p className="tabular text-white/70">GST {money(m.gst)}</p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-[2px] sm:gap-2" aria-hidden>
        {months.map((m) => (
          <span
            key={m.month}
            className="flex-1 text-center text-[10px] text-muted sm:text-xs"
          >
            {short(m.month)}
          </span>
        ))}
      </div>
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const w = 96;
  const h = 28;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const x = (i: number) =>
    values.length === 1 ? w / 2 : 4 + (i * (w - 8)) / (values.length - 1);
  const y = (v: number) =>
    hi === lo ? h / 2 : h - 4 - ((v - lo) / (hi - lo)) * (h - 8);
  const d = values
    .map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join(" ");
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden
      className="overflow-visible"
    >
      <path
        d={d}
        fill="none"
        stroke="#0e1116"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle
        cx={x(values.length - 1)}
        cy={y(values[values.length - 1])}
        r="3"
        fill="#0e1116"
        stroke="#fff"
        strokeWidth="2"
      />
    </svg>
  );
}
