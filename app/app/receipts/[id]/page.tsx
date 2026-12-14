import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { Review } from "@/components/receipt/review";
import { StatusBadge } from "@/components/receipt/status";
import { CATEGORIES } from "@/lib/receipt/categories";
import { pickFields } from "@/lib/receipt/types";
import { hasReader } from "@/lib/receipt/extract";
import { findDuplicate, getReceipt, reviewQueue } from "@/lib/receipt/store";
import { today } from "@/lib/utils";
import { requireSignedIn } from "@/lib/auth";

export const metadata = { title: "Review receipt" };

export default async function ReceiptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ draft?: string; saved?: string; left?: string }> }) {
  const { bid } = await requireSignedIn();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const r = await getReceipt(bid, id);
  if (!r) notFound();
  const duplicateOf = await findDuplicate(bid, r, r.id);
  const { draft, saved } = await searchParams;
  const waiting = (await reviewQueue(bid, r.id)).length;
  return (
    <>
      <Link href="/app/receipts" className="mb-2 -ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Receipts
      </Link>
      <PageHeader title={<span className="flex flex-wrap items-center gap-3">{r.vendor ?? "New receipt"} <StatusBadge status={r.status} /></span>} sub={r.status === "saved" ? "In your books. You can still fix anything." : "Check each field against the photo, then save."} />
      {saved && (
        <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          Saved. Here&apos;s the next one{waiting ? `, then ${waiting} more` : ""}.
        </p>
      )}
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
        aiMs={r.ai_ms}
        error={r.error}
        duplicateOf={duplicateOf}
        today={today()}
        categories={CATEGORIES}
        canReread={hasReader()}
        waiting={r.status === "saved" ? 0 : waiting}
        fromMemory={r.from_memory}
        isPdf={r.image_mime === "application/pdf"}
      />
    </>
  );
}
