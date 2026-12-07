"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";

const STEPS = ["Shrinking the photo", "Reading the vendor and date", "Reading items and taxes", "Checking the math"];

/** The demo doesn't send photos anywhere. You pick a sample, watch it "read", then land on the review screen. */
export function DemoScanner({ samples }: { samples: { id: number; vendor: string }[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (picked == null) return;
    if (step >= STEPS.length) {
      router.push(`/demo/receipts/${picked}`);
      return;
    }
    const t = setTimeout(() => setStep((s) => s + 1), reduce ? 150 : 650);
    return () => clearTimeout(t);
  }, [picked, step, router, reduce]);

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">In the real app you take a photo or pick one from your phone. Here, pick a sample receipt.</p>
      <ul className="grid grid-cols-3 gap-3">
        {samples.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              disabled={picked != null}
              onClick={() => setPicked(s.id)}
              className="group block w-full overflow-hidden rounded-2xl border border-line bg-white text-left shadow-card transition hover:border-brand-400 disabled:opacity-60 aria-pressed:border-brand-600 aria-pressed:ring-4 aria-pressed:ring-brand-100"
              aria-pressed={picked === s.id}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/demo-receipts/${s.id}.jpg`} alt="" className="aspect-[3/4] w-full object-cover object-top" />
              <span className="block truncate px-3 py-2 text-xs font-medium sm:text-sm">{s.vendor}</span>
            </button>
          </li>
        ))}
      </ul>
      {picked != null && (
        <ol className="space-y-2 rounded-2xl border border-line bg-white p-4 text-sm shadow-card" aria-live="polite">
          {STEPS.map((label, i) => (
            <li key={label} className={i > step ? "text-slate-400" : ""}>
              <span className="inline-flex items-center gap-2">
                {i < step ? <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> : i === step ? <Loader2 className="h-4 w-4 animate-spin text-brand-600" aria-hidden /> : <span className="h-4 w-4 rounded-full border border-slate-300" aria-hidden />}
                {label}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
