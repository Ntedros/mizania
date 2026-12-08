"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, ImageUp, Keyboard, Loader2, TriangleAlert, XCircle } from "lucide-react";
import { BLUR_THRESHOLD, shrinkPhoto } from "@/lib/receipt/compress";
import { buttonClass } from "@/components/ui";

type Item = { key: string; name: string; state: "preparing" | "reading" | "done" | "failed"; id?: number; error?: string; blurry?: boolean; preview?: string; pdf?: boolean };

/** Take or pick photos, shrink them here, send them one at a time, then open the review screen. */
export function Scanner({ aiReady }: { aiReady: boolean }) {
  const router = useRouter();
  const camera = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  // "Several in a row": stay on this page after each photo, so you can snap the next one right away.
  const [batch, setBatch] = useState(false);
  useEffect(() => {
    try {
      setBatch(localStorage.getItem("mizania-batch") === "1");
    } catch {}
  }, []);
  const toggleBatch = () =>
    setBatch((b) => {
      try {
        localStorage.setItem("mizania-batch", b ? "0" : "1");
      } catch {}
      return !b;
    });
  // Uploads run one after another in the background, so the camera is free for the next photo.
  const chain = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  const patch = (key: string, p: Partial<Item>) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...p } : x)));

  function run(list: FileList | null) {
    if (!list?.length) return;
    const picked = Array.from(list).slice(0, 20);
    const added: Item[] = picked.map((f, i) => ({ key: `${Date.now()}-${i}`, name: f.name || "Photo", state: "preparing" }));
    setItems((xs) => [...added, ...xs]);
    pending.current += picked.length;
    const stayHere = batch || picked.length > 1;
    chain.current = chain.current.then(() => upload(picked, added, stayHere));
  }

  async function upload(picked: File[], added: Item[], stayHere: boolean) {
    let lastId: number | undefined;
    for (let i = 0; i < picked.length; i++) {
      const key = added[i].key;
      try {
        const f = picked[i];
        const fd = new FormData();
        if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
          // PDFs go up as they are: they're already sharp and usually small.
          if (f.size > 4 * 1024 * 1024) throw new Error("This PDF is over 4 MB. Save a smaller copy, or take a photo instead.");
          patch(key, { state: "reading", pdf: true });
          fd.set("image", f, "invoice.pdf");
        } else {
          const { blob, width, height, sharpness } = await shrinkPhoto(f);
          patch(key, { state: "reading", blurry: sharpness < BLUR_THRESHOLD, preview: URL.createObjectURL(blob) });
          fd.set("image", blob, "receipt.jpg");
          fd.set("width", String(width));
          fd.set("height", String(height));
        }
        const res = await fetch("/api/receipts", { method: "POST", body: fd });
        const body = (await res.json().catch(() => ({}))) as { id?: number; error?: string };
        if (!res.ok || !body.id) throw new Error(body.error || "Upload failed. Check your connection and try again.");
        lastId = body.id;
        patch(key, { state: "done", id: body.id });
      } catch (e) {
        patch(key, { state: "failed", error: e instanceof Error ? e.message : "Something went wrong." });
      }
    }
    pending.current -= picked.length;
    if (!stayHere && lastId && pending.current === 0) router.push(`/app/receipts/${lastId}`);
  }

  const ready = items.filter((i) => i.id).map((i) => i.id!);
  const working = items.some((i) => i.state === "preparing" || i.state === "reading");

  async function manual() {
    setBusy(true);
    const fd = new FormData();
    fd.set("manual", "1");
    const res = await fetch("/api/receipts", { method: "POST", body: fd });
    const body = (await res.json().catch(() => ({}))) as { id?: number };
    if (body.id) router.push(`/app/receipts/${body.id}`);
    else setBusy(false);
  }

  return (
    <div className="space-y-6">
      {!aiReady && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          The AI reader isn&apos;t set up yet, so photos are saved but not read. You can still type each one in. See <Link href="/app/settings" className="font-semibold underline">Settings</Link>.
        </p>
      )}
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-white px-4 py-3 shadow-card">
        <div className="text-sm">
          <p className="font-semibold">Several in a row</p>
          <p className="text-muted">Stay on the camera after each photo, then review them all.</p>
        </div>
        <button type="button" role="switch" aria-checked={batch} aria-label="Scan several in a row" onClick={toggleBatch} className="relative inline-flex h-8 w-14 shrink-0 items-center rounded-full bg-slate-200 transition aria-checked:bg-ink">
          <span className={`inline-block h-6 w-6 rounded-full bg-white shadow transition ${batch ? "translate-x-7" : "translate-x-1"}`} />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" disabled={busy} onClick={() => camera.current?.click()} className={buttonClass("primary", "xl", "h-28 w-full flex-col gap-1.5 text-lg")}>
          <Camera className="h-7 w-7" aria-hidden />
          {batch && items.length ? "Take the next photo" : "Take a photo"}
        </button>
        <button type="button" disabled={busy} onClick={() => files.current?.click()} className={buttonClass("secondary", "xl", "h-28 w-full flex-col gap-1.5 text-lg")}>
          <ImageUp className="h-7 w-7 text-brand-700" aria-hidden />
          Photos or PDFs
        </button>
      </div>
      <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => (run(e.target.files), (e.target.value = ""))} />
      <input ref={files} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,.pdf" multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => (run(e.target.files), (e.target.value = ""))} />

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
        <p>Lay it flat, fill the frame, and get all four corners. Emailed invoices: upload the PDF. Up to 20 at a time.</p>
        <button type="button" onClick={manual} disabled={busy} className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline disabled:opacity-60">
          <Keyboard className="h-4 w-4" aria-hidden /> Type one in instead
        </button>
      </div>

      {ready.length > 0 && (batch || ready.length > 1) && (
        <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 flex items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-pop md:bottom-4">
          <p className="text-sm">
            <span className="font-semibold">{ready.length} ready to review</span>
            {working && <span className="text-slate-400"> · still reading more</span>}
          </p>
          <Link href={`/app/receipts/${ready[ready.length - 1]}`} className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-ink hover:bg-slate-100">
            Review them
          </Link>
        </div>
      )}
      {items.length > 0 && (
        <ul className="space-y-2" aria-live="polite">
          {items.map((it) => (
            <li key={it.key} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3 shadow-card">
              {it.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={it.preview} alt="" className="h-14 w-11 shrink-0 rounded-md border border-line object-cover" />
              ) : it.pdf ? (
                <div className="grid h-14 w-11 shrink-0 place-items-center rounded-md border border-line bg-rose-50 text-[10px] font-bold text-rose-700">PDF</div>
              ) : (
                <div className="h-14 w-11 shrink-0 rounded-md bg-slate-100" />
              )}
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-medium">{it.name}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-muted">
                  {it.state === "preparing" && (<><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Preparing photo…</>)}
                  {it.state === "reading" && (<><Loader2 className="h-4 w-4 animate-spin text-brand-600" aria-hidden /> Reading the receipt…</>)}
                  {it.state === "done" && (<><CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> Read. Ready to review.</>)}
                  {it.state === "failed" && (<><XCircle className="h-4 w-4 text-rose-600" aria-hidden /> {it.error}</>)}
                </p>
                {it.blurry && it.state !== "failed" && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-amber-800">
                    <TriangleAlert className="h-3.5 w-3.5" aria-hidden /> This photo looks blurry. Check the numbers closely, or retake it.
                  </p>
                )}
              </div>
              {it.id && (
                <Link href={`/app/receipts/${it.id}`} className={buttonClass("secondary", "sm")}>
                  Review
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
