import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { Review } from "@/components/receipt/review";
import { StatusBadge } from "@/components/receipt/status";
import { CATEGORIES } from "@/lib/receipt/categories";
import { pickFields } from "@/lib/receipt/types";
import { demoAi, demoReceipts } from "@/lib/demo/data";

export const metadata = { title: "Review receipt" };

export function generateStaticParams() {
  return demoReceipts.map((r) => ({ id: String(r.id) }));
}

export default async function DemoReceipt({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const r = demoReceipts.find((x) => x.id === id);
  if (!r) notFound();
  return (
    <>
      <Link href="/demo/receipts" className="mb-2 -ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Receipts
      </Link>
      <PageHeader title={<span className="flex flex-wrap items-center gap-3">{r.vendor} <StatusBadge status={r.status} /></span>} sub={r.status === "saved" ? "In the books. Try changing a number to see the checks react." : "The AI flagged something. Compare the total with the photo."} />
      <Review id={r.id} fields={pickFields(r)} status={r.status} imageUrl={`/demo-receipts/${r.id}.jpg`} ai={demoAi(r.id)} aiMs={r.ai_ms} error={null} duplicateOf={null} today="2026-12-06" categories={CATEGORIES} fromMemory={r.from_memory} demo />
    </>
  );
}
