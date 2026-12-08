import { CheckCircle2, CircleDashed, XCircle } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { CATEGORIES } from "@/lib/receipt/categories";
import { AiCheck } from "@/components/ai-check";
import { hasReader } from "@/lib/receipt/extract";
import { sql } from "@/lib/db";
import { listRules } from "@/lib/receipt/store";
import { forgetVendorAction } from "@/lib/receipt/actions";
import { PAYMENT_LABEL } from "@/lib/receipt/types";

export const metadata = { title: "Settings" };

async function counts() {
  const [r] = await sql<{ receipts: number; photos: number; mb: number }[]>`
    select (select count(*)::int from receipts) as receipts, (select count(*)::int from receipt_images) as photos,
      round(coalesce((select sum(octet_length(bytes)) from receipt_images), 0) / 1048576.0, 1)::float8 as mb`;
  return r;
}

export default async function SettingsPage() {
  const [c, rules] = await Promise.all([counts(), listRules()]);
  const rows: { name: string; state: "on" | "off" | "soon"; text: string }[] = [
    { name: "AI reader", state: hasReader() ? "on" : "off", text: hasReader() ? "Reading receipts with AI vision. You check every field before it's saved." : "Add AI_API_KEY in Vercel to turn it on. Until then, type receipts in by hand." },
    { name: "Excel and CSV downloads", state: "on", text: "From the Receipts page. Opens in Excel, Google Sheets or Numbers." },
    { name: "Google Sheets sync", state: "soon", text: "Next step: each saved receipt adds a row to a sheet you share with Mizania." },
    { name: "Excel on OneDrive sync", state: "soon", text: "After that: a live workbook in your OneDrive. Until then, download the Excel file." },
  ];
  const Icon = { on: CheckCircle2, off: XCircle, soon: CircleDashed };
  const tone = { on: "text-emerald-600", off: "text-rose-600", soon: "text-slate-400" };
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Settings" />
      <Card className="divide-y divide-line">
        {rows.map((r) => {
          const I = Icon[r.state];
          return (
            <div key={r.name} className="flex gap-3 p-4">
              <I className={`mt-0.5 h-5 w-5 shrink-0 ${tone[r.state]}`} aria-hidden />
              <div className="text-sm">
                <p className="font-medium">
                  {r.name} <span className="sr-only">({r.state === "on" ? "on" : r.state === "off" ? "off" : "coming soon"})</span>
                </p>
                <p className="mt-0.5 text-muted">{r.text}</p>
                {r.name === "AI reader" && <AiCheck />}
              </div>
            </div>
          );
        })}
      </Card>
      <Card className="p-5 text-sm">
        <h2 className="font-semibold">Your records</h2>
        <p className="mt-1 text-muted">
          {c.receipts} receipts and {c.photos} photos ({c.mb} MB). Photos are kept with each receipt. The CRA asks businesses to keep records for six years, so don&apos;t delete them early.
        </p>
      </Card>
      <Card className="text-sm">
        <div className="p-5 pb-3">
          <h2 className="font-semibold">Vendor memory</h2>
          <p className="mt-1 text-muted">When you save a receipt, Mizania remembers the vendor&apos;s category, card and GST number, and fills them in next time. Save one with a different category and it learns the new one.</p>
        </div>
        {rules.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {rules.map((r) => (
              <li key={r.vendor_key} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{r.vendor}</p>
                  <p className="text-xs text-muted">
                    {[r.category ?? "No category", r.payment_method && PAYMENT_LABEL[r.payment_method] + (r.card_last4 ? ` ****${r.card_last4}` : ""), r.supplier_gst_number && `GST# ${r.supplier_gst_number}`].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span className="text-xs text-muted">
                  {r.uses} receipt{r.uses === 1 ? "" : "s"}
                </span>
                <form action={forgetVendorAction}>
                  <input type="hidden" name="key" value={r.vendor_key} />
                  <button type="submit" className="rounded-lg px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50" aria-label={`Forget ${r.vendor}`}>
                    Forget
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-t border-line px-5 py-4 text-muted">Nothing yet. Save a receipt and its vendor shows up here.</p>
        )}
      </Card>
      <Card className="p-5 text-sm">
        <h2 className="font-semibold">Categories</h2>
        <p className="mt-1 text-muted">Built for a restaurant. The AI picks one for each receipt, and you can change it.</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {CATEGORIES.map((x) => (
            <li key={x} className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
              {x}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
