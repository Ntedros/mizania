import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { Review } from "@/components/receipt/review";
import { StatusBadge } from "@/components/receipt/status";
import { CATEGORIES } from "@/lib/receipt/categories";
import { pickFields } from "@/lib/receipt/types";
import { hasReader } from "@/lib/receipt/extract";
import { findDuplicate, getReceipt } from "@/lib/receipt/store";
import { today } from "@/lib/utils";

export const metadata = { title: "Review receipt" };

export default async function ReceiptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ draft?: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const r = await getReceipt(id);
  if (!r) notFound();
  const duplicateOf = await findDuplicate(r, r.id);
  const { draft } = await searchParams;
  return (
    <>
      <Link href="/receipts" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Receipts
      </Link>
      <PageHeader title={<span className="flex flex-wrap items-center gap-3">{r.vendor ?? "New receipt"} <StatusBadge status={r.status} /></span>} sub={r.status === "saved" ? "In your books. You can still fix anything." : "Check each field against the photo, then save."} />
      {draft && (
        <p role="status" className="mb-4 rounded-xl border border-line bg-white px-4 py-3 text-sm">
          Draft kept. It stays in “Waiting for you” until you save it.
        </p>
      )}
      <Review
        key={r.updated_at.toISOString()}
        id={r.id}
        fields={pickFields(r)}
        status={r.status}
        imageUrl={r.has_image ? `/api/receipts/${r.id}/image` : null}
        ai={r.ai_read && { confidence: r.ai_read.confidence, unreadable: r.ai_read.unreadable, is_receipt: r.ai_read.is_receipt }}
        aiModel={r.ai_model}
        aiMs={r.ai_ms}
        error={r.error}
        duplicateOf={duplicateOf}
        today={today()}
        categories={CATEGORIES}
        canReread={hasReader()}
        fromMemory={r.from_memory}
        isPdf={r.image_mime === "application/pdf"}
      />
    </>
  );
}
