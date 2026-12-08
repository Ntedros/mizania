"use client";
import { useActionState, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { AlertCircle, History, Info, Loader2, Plus, RotateCw, Sparkles, Trash2, TriangleAlert, ZoomIn } from "lucide-react";
import { Badge, Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { cn, money, round2 } from "@/lib/utils";
import { checkReceipt, GST_RATE, itcStatus, PST_RATE, type Check } from "@/lib/receipt/checks";
import { EMPTY, PAYMENT_LABEL, PAYMENT_METHODS, receiptFields, type AiRead, type ReceiptFields } from "@/lib/receipt/types";
import { applyRule, MEMORY_LABEL, type MemoryField, type VendorRule } from "@/lib/receipt/vendor-memory";
import { deleteReceiptAction, saveReceiptAction, type SaveState } from "@/lib/receipt/actions";

type Draft = Record<Exclude<keyof ReceiptFields, "line_items">, string> & { line_items: { description: string; quantity: string; unit_price: string; amount: string }[] };
const LABEL: Record<string, string> = { subtotal: "subtotal", gst: "GST", pst: "PST", other_tax: "other tax", tip: "tip", total: "total", card_last4: "card digits (4 numbers)", supplier_gst_number: "supplier's GST # (like 123456789 RT0001)", receipt_date: "date", line_items: "items (numbers only in qty and amounts)" };
type MoneyKey = "subtotal" | "gst" | "pst" | "other_tax" | "tip" | "total";

const s = (v: unknown) => (v == null ? "" : String(v));
function toDraft(f: ReceiptFields): Draft {
  const d = {} as Draft;
  for (const k of Object.keys(EMPTY) as (keyof ReceiptFields)[]) if (k !== "line_items") (d as Record<string, string>)[k] = s(f[k]);
  d.line_items = f.line_items.map((i) => ({ description: i.description, quantity: s(i.quantity), unit_price: s(i.unit_price), amount: s(i.amount) }));
  return d;
}
function fromDraft(d: Draft) {
  return receiptFields.safeParse({ ...d, line_items: d.line_items.filter((i) => i.description.trim() || i.amount.trim()) });
}

export type ReviewProps = {
  id: number;
  fields: ReceiptFields;
  status: "reading" | "review" | "saved" | "failed";
  imageUrl: string | null;
  ai: Pick<AiRead, "confidence" | "unreadable" | "is_receipt"> | null;
  aiMs: number | null;
  error: string | null;
  duplicateOf: { id: number; vendor: string | null; receipt_date: string | null } | null;
  today: string;
  categories: readonly string[];
  demo?: boolean;
  canReread?: boolean;
  fromMemory?: string[];
  isPdf?: boolean;
  /** Other receipts waiting for review. When there are some, Save moves on to the next one. */
  waiting?: number;
};

export function Review(p: ReviewProps) {
  const router = useRouter();
  const [d, setD] = useState<Draft>(() => toDraft(p.fields));
  const [state, action, pending] = useActionState<SaveState, FormData>(saveReceiptAction, null);
  const [rereading, setRereading] = useState(false);
  const [rereadErr, setRereadErr] = useState<string | null>(null);
  const [demoNote, setDemoNote] = useState(false);
  const [memory, setMemory] = useState<string[]>(p.fromMemory ?? []);
  // Which button was pressed. Set on click, before the form submits.
  const [intent, setIntent] = useState<"save" | "draft">("save");
  const parsed = useMemo(() => fromDraft(d), [d]);
  const checks: Check[] = useMemo(() => (parsed.success ? checkReceipt(parsed.data, { today: p.today, duplicateOf: p.duplicateOf }) : []), [parsed, p.today, p.duplicateOf]);
  const itc = parsed.success ? itcStatus(parsed.data) : null;
  const flagged = new Set(checks.filter((c) => c.level !== "info").map((c) => c.field));
  const fe = state?.fieldErrors ?? {};
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setD((x) => ({ ...x, [k]: e.target.value }));
  const setItem = (i: number, k: keyof Draft["line_items"][number], v: string) => setD((x) => ({ ...x, line_items: x.line_items.map((it, j) => (j === i ? { ...it, [k]: v } : it)) }));
  const num = (k: MoneyKey) => (parsed.success ? parsed.data[k] : null);

  /** Typed the vendor by hand? Fill blanks from what Mizania remembers about them. */
  async function recall() {
    if (p.demo || !d.vendor.trim()) return;
    const res = await fetch(`/api/vendors/rule?name=${encodeURIComponent(d.vendor)}`).catch(() => null);
    const rule = res?.ok ? ((await res.json()) as { rule: VendorRule | null }).rule : null;
    if (!rule) return;
    const blankCategory = !d.category;
    const { fields, applied } = applyRule(
      { category: d.category || null, payment_method: (d.payment_method || null) as ReceiptFields["payment_method"], card_last4: d.card_last4 || null, supplier_gst_number: d.supplier_gst_number || null },
      blankCategory ? rule : { ...rule, category: null },
    );
    if (!applied.length) return;
    setD((x) => ({ ...x, category: fields.category ?? "", payment_method: fields.payment_method ?? "", card_last4: fields.card_last4 ?? "", supplier_gst_number: fields.supplier_gst_number ?? "" }));
    setMemory(applied);
  }

  async function reread() {
    setRereading(true);
    setRereadErr(null);
    const res = await fetch(`/api/receipts/${p.id}/reread`, { method: "POST" });
    if (!res.ok) setRereadErr(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn't read it again.");
    setRereading(false);
    if (res.ok) window.location.reload();
    else router.refresh();
  }

  const fieldsJson = parsed.success ? JSON.stringify(parsed.data) : JSON.stringify({ ...d });
  const moneyHelp = (k: "gst" | "pst", rate: number) => {
    const sub = num("subtotal");
    if (sub == null || sub <= 0 || d[k] !== "") return null;
    const v = round2(sub * rate);
    return (
      <button type="button" onClick={() => setD((x) => ({ ...x, [k]: v.toFixed(2) }))} className="mt-1 text-xs font-medium text-brand-700 hover:underline">
        Fill in {Math.round(rate * 100)}% ({money(v)})
      </button>
    );
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* The photo stays in view while you check the numbers. */}
      <div className="lg:sticky lg:top-6 lg:self-start">
        <Card className="overflow-hidden">
          {p.imageUrl && p.isPdf ? (
            <a href={p.imageUrl} target="_blank" rel="noreferrer" className="flex items-center gap-4 bg-slate-50 p-6 hover:bg-slate-100">
              <span className="grid h-16 w-12 shrink-0 place-items-center rounded-lg border border-line bg-white text-xs font-bold text-rose-700 shadow-sm">PDF</span>
              <span className="text-sm">
                <span className="block font-semibold text-ink">PDF invoice</span>
                <span className="text-brand-700 underline-offset-4 hover:underline">Open it in a new tab to check the numbers</span>
              </span>
            </a>
          ) : p.imageUrl ? (
            <a href={p.imageUrl} target="_blank" rel="noreferrer" className="group relative block bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.imageUrl} alt="Photo of the receipt" className="mx-auto max-h-[70vh] w-auto object-contain" />
              <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium text-slate-700 shadow group-hover:bg-white">
                <ZoomIn className="h-3.5 w-3.5" aria-hidden /> Full size
              </span>
            </a>
          ) : (
            <div className="grid h-56 place-items-center bg-slate-50 px-6 text-center text-sm text-muted">No photo. This one was typed in by hand.</div>
          )}
          {p.ai && (
            <div className="space-y-2 border-t border-line p-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="h-4 w-4 text-brand-600" aria-hidden />
                <span className="font-medium">Read by AI</span>
                <Badge tone={p.ai.confidence === "high" ? "green" : p.ai.confidence === "medium" ? "amber" : "red"}>{p.ai.confidence} confidence</Badge>
                {p.aiMs != null && <span className="text-xs text-muted">in {(p.aiMs / 1000).toFixed(1)}s</span>}
              </div>
              {p.ai.unreadable.length > 0 && <p className="text-muted">Couldn&apos;t read clearly: {p.ai.unreadable.join(", ")}.</p>}
              <p className="text-xs text-muted">Nothing counts until you save it. Check it against the photo.</p>
            </div>
          )}
          {memory.length > 0 && (
            <p className="flex gap-2 border-t border-line px-4 py-3 text-sm text-slate-700">
              <History className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
              <span>
                Filled in from last time with this vendor: {memory.map((m) => MEMORY_LABEL[m as MemoryField] ?? m).join(", ")}.
              </span>
            </p>
          )}
          {p.canReread && p.imageUrl && (
            <div className="border-t border-line p-3">
              <Button variant="ghost" size="sm" onClick={reread} disabled={rereading}>
                {rereading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <RotateCw className="h-4 w-4" aria-hidden />}
                {rereading ? "Reading again…" : "Read it again"}
              </Button>
              {rereadErr && <p className="mt-1 text-xs text-rose-700">{rereadErr}</p>}
            </div>
          )}
        </Card>
      </div>

      <form action={p.demo ? undefined : action} onSubmit={p.demo ? (e) => (e.preventDefault(), setDemoNote(true)) : undefined} className="space-y-5">
        <input type="hidden" name="id" value={p.id} />
        <input type="hidden" name="fields" value={fieldsJson} />
        <input type="hidden" name="intent" value={intent} />

        {p.error && (
          <p className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {p.error}
          </p>
        )}
        <Checks checks={checks} />

        <Card className="p-5">
          <h2 className="mb-4 font-semibold">Who and when</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vendor" htmlFor="vendor" error={fe.vendor} className="sm:col-span-2">
              <Input id="vendor" value={d.vendor} onChange={set("vendor")} onBlur={recall} className={cn(flagged.has("vendor") && "border-amber-400")} />
            </Field>
            <Field label="Supplier's GST/HST #" htmlFor="supplier_gst_number" error={fe.supplier_gst_number} hint="Needed to claim GST back on $100 and up.">
              <Input id="supplier_gst_number" value={d.supplier_gst_number} onChange={set("supplier_gst_number")} placeholder="123456789 RT0001" className={cn(flagged.has("supplier_gst_number") && "border-amber-400")} />
            </Field>
            <Field label="Billed to" htmlFor="billed_to" error={fe.billed_to} hint="Your business name, if the invoice shows one.">
              <Input id="billed_to" value={d.billed_to} onChange={set("billed_to")} className={cn(flagged.has("billed_to") && "border-amber-400")} />
            </Field>
            <Field label="Date" htmlFor="receipt_date" error={fe.receipt_date}>
              <Input id="receipt_date" type="date" value={d.receipt_date} onChange={set("receipt_date")} max="2100-12-31" className={cn(flagged.has("receipt_date") && "border-amber-400")} />
            </Field>
            <Field label="Receipt or invoice #" htmlFor="receipt_number" error={fe.receipt_number}>
              <Input id="receipt_number" value={d.receipt_number} onChange={set("receipt_number")} />
            </Field>
            <Field label="Paid by" htmlFor="payment_method" error={fe.payment_method}>
              <Select id="payment_method" value={d.payment_method} onChange={set("payment_method")}>
                <option value="">Not shown</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_LABEL[m]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Card, last 4 digits" htmlFor="card_last4" error={fe.card_last4} hint="Only the last 4. Never the full number.">
              <Input id="card_last4" value={d.card_last4} onChange={set("card_last4")} inputMode="numeric" maxLength={4} pattern="\d{4}" />
            </Field>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Money</h2>
            {itc && itc.state !== "no_gst" && <Badge tone={itc.state === "ok" ? "green" : "amber"}>{itc.state === "ok" ? "GST can be claimed back" : "GST credit at risk"}</Badge>}
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {(
              [
                ["subtotal", "Subtotal"],
                ["gst", "GST (5%)"],
                ["pst", "PST (7%)"],
                ["other_tax", "Other tax or fees"],
                ["tip", "Tip"],
                ["total", "Total paid"],
              ] as const
            ).map(([k, label]) => (
              <Field key={k} label={label} htmlFor={k} error={fe[k]}>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
                  <Input id={k} value={d[k]} onChange={set(k)} inputMode="decimal" className={cn("pl-6 tabular", k === "total" && "font-semibold", flagged.has(k) && "border-amber-400")} />
                </div>
                {k === "gst" && moneyHelp("gst", GST_RATE)}
                {k === "pst" && moneyHelp("pst", PST_RATE)}
              </Field>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Items</h2>
            <span className="text-xs text-muted">{d.line_items.length ? `${d.line_items.length} on this receipt` : "Optional"}</span>
          </div>
          {d.line_items.length > 0 && (
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Items">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="text-left text-xs text-muted">
                  <tr>
                    <th className="pb-2 font-medium">Item</th>
                    <th className="w-20 pb-2 font-medium">Qty</th>
                    <th className="w-28 pb-2 font-medium">Each</th>
                    <th className="w-28 pb-2 font-medium">Amount</th>
                    <th className="w-10 pb-2" />
                  </tr>
                </thead>
                <tbody>
                  {d.line_items.map((it, i) => (
                    <tr key={i}>
                      <td className="py-1 pr-2">
                        <Input aria-label={`Item ${i + 1} description`} value={it.description} onChange={(e) => setItem(i, "description", e.target.value)} className="h-9 pointer-coarse:h-11" />
                      </td>
                      <td className="py-1 pr-2">
                        <Input aria-label={`Item ${i + 1} quantity`} value={it.quantity} onChange={(e) => setItem(i, "quantity", e.target.value)} inputMode="decimal" className="h-9 pointer-coarse:h-11 tabular" />
                      </td>
                      <td className="py-1 pr-2">
                        <Input aria-label={`Item ${i + 1} price each`} value={it.unit_price} onChange={(e) => setItem(i, "unit_price", e.target.value)} inputMode="decimal" className="h-9 pointer-coarse:h-11 tabular" />
                      </td>
                      <td className="py-1 pr-2">
                        <Input aria-label={`Item ${i + 1} amount`} value={it.amount} onChange={(e) => setItem(i, "amount", e.target.value)} inputMode="decimal" className="h-9 pointer-coarse:h-11 tabular" />
                      </td>
                      <td className="py-1">
                        <button type="button" aria-label={`Remove item ${i + 1}`} onClick={() => setD((x) => ({ ...x, line_items: x.line_items.filter((_, j) => j !== i) }))} className="grid h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700">
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {fe.line_items && <p className="mt-1 text-xs font-medium text-rose-700">{fe.line_items}</p>}
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => setD((x) => ({ ...x, line_items: [...x.line_items, { description: "", quantity: "", unit_price: "", amount: "" }] }))}>
            <Plus className="h-4 w-4" aria-hidden /> Add an item
          </Button>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 font-semibold">For the books</h2>
          <div className="grid gap-4">
            <Field label="Category" htmlFor="category" error={fe.category}>
              <Select id="category" value={d.category} onChange={set("category")} className={cn(flagged.has("category") && "border-amber-400")}>
                <option value="">Pick one</option>
                {p.categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Notes" htmlFor="notes" hint="What it was for, or anything your accountant should know." error={fe.notes}>
              <Textarea id="notes" rows={2} value={d.notes} onChange={set("notes")} />
            </Field>
          </div>
        </Card>

        {state?.error && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-900">
            {state.error}
          </p>
        )}
        {!parsed.success && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
            Fix these to save: {[...new Set(parsed.error.issues.map((i) => LABEL[String(i.path[0])] ?? String(i.path[0])))].join(", ")}.
          </p>
        )}
        {demoNote && (
          <p role="status" className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
            This is the demo, so nothing is saved. In the real app, this receipt would go to your list and your spreadsheet.
          </p>
        )}
        <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 -mx-4 flex flex-wrap items-center gap-2 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur md:bottom-4 md:mx-0 md:rounded-2xl md:border md:bg-white/95 md:shadow-pop">
          <Button type="submit" onClick={() => flushSync(() => setIntent("save"))} size="lg" disabled={pending || !parsed.success}>
            {pending ? "Saving…" : p.status === "saved" ? "Save changes" : p.waiting ? `Save and next (${p.waiting})` : "Save receipt"}
          </Button>
          {p.status !== "saved" && (
            <Button type="submit" onClick={() => flushSync(() => setIntent("draft"))} variant="secondary" size="lg" disabled={pending || !parsed.success}>
              Keep as draft
            </Button>
          )}
          <span className="ml-auto text-sm text-muted">
            Total <span className="font-semibold tabular text-ink">{money(num("total"))}</span>
          </span>
        </div>
      </form>
      {!p.demo && (
        <form
          action={deleteReceiptAction}
          onSubmit={(e) => {
            if (!window.confirm("Delete this receipt and its photo? This can't be undone.")) e.preventDefault();
          }}
          className="lg:col-start-2"
        >
          <input type="hidden" name="id" value={p.id} />
          <Button type="submit" variant="ghost" size="sm" className="text-rose-700 hover:bg-rose-50 hover:text-rose-800">
            <Trash2 className="h-4 w-4" aria-hidden /> Delete receipt
          </Button>
        </form>
      )}
    </div>
  );
}

function Checks({ checks }: { checks: Check[] }) {
  if (!checks.length)
    return <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">Everything adds up. Check it against the photo, then save.</p>;
  const icon = { error: AlertCircle, warn: TriangleAlert, info: Info };
  const tone = { error: "border-rose-200 bg-rose-50 text-rose-900", warn: "border-amber-200 bg-amber-50 text-amber-950", info: "border-slate-200 bg-white text-slate-700" };
  return (
    <ul className="space-y-2" aria-label="Things to check">
      {checks.map((c, i) => {
        const I = icon[c.level];
        return (
          <li key={i} className={cn("flex gap-2 rounded-xl border px-4 py-2.5 text-sm", tone[c.level])}>
            <I className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {c.text}
          </li>
        );
      })}
    </ul>
  );
}
