import { Download } from "lucide-react";
import { Button, ButtonLink, Input, Select } from "@/components/ui";
import { PackageButton } from "./package-button";
import type { ListFilter } from "@/lib/receipt/store";

/** A plain GET form, so filters live in the URL and work without JavaScript. */
export function Filters({ action, f, categories, exportBase }: { action: string; f: ListFilter; categories: readonly string[]; exportBase: string }) {
  const qs = new URLSearchParams(Object.entries({ from: f.from, to: f.to, category: f.category, q: f.q }).filter((e): e is [string, string] => Boolean(e[1]))).toString();
  return (
    <div className="mb-5 space-y-3">
      <form action={action} className="grid grid-cols-2 gap-2 xl:grid-cols-[1fr_auto_auto_auto_auto_auto]">
        <label className="col-span-2 xl:col-span-1">
          <span className="sr-only">Search vendor, notes or receipt number</span>
          <Input name="q" defaultValue={f.q} placeholder="Search vendor, notes, receipt #" />
        </label>
        <label>
          <span className="sr-only">From</span>
          <Input type="date" name="from" defaultValue={f.from} aria-label="From date" />
        </label>
        <label>
          <span className="sr-only">To</span>
          <Input type="date" name="to" defaultValue={f.to} aria-label="To date" />
        </label>
        <label>
          <span className="sr-only">Category</span>
          <Select name="category" defaultValue={f.category ?? ""} aria-label="Category">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </label>
        <label>
          <span className="sr-only">Status</span>
          <Select name="status" defaultValue={f.status ?? "all"} aria-label="Status">
            <option value="all">Any status</option>
            <option value="saved">Saved</option>
            <option value="review">To review</option>
            <option value="failed">Couldn&apos;t read</option>
          </Select>
        </label>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">Download saved receipts{f.from || f.to ? " in these dates" : ""}:</span>
        <ButtonLink href={`${exportBase}?format=xlsx${qs ? `&${qs}` : ""}`} variant="secondary" size="sm" prefetch={false}>
          <Download className="h-4 w-4" aria-hidden /> Excel
        </ButtonLink>
        <ButtonLink href={`${exportBase}?format=csv${qs ? `&${qs}` : ""}`} variant="secondary" size="sm" prefetch={false}>
          <Download className="h-4 w-4" aria-hidden /> CSV
        </ButtonLink>
        <PackageButton exportBase={exportBase} query={qs} />
      </div>
    </div>
  );
}
