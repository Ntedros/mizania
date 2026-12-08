"use client";
import { useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui";

/** Runs a tiny test call so you know the AI reader works before scanning. */
export function AiCheck() {
  const [state, setState] = useState<{ busy: boolean; ok?: boolean; text?: string }>({ busy: false });
  async function run() {
    setState({ busy: true });
    try {
      const res = await fetch("/api/ai-check", { method: "POST" });
      const r = (await res.json()) as { ok: boolean; error?: string; model?: string; ms?: number };
      setState({ busy: false, ok: r.ok, text: r.ok ? `Working. ${r.model} answered in ${((r.ms ?? 0) / 1000).toFixed(1)}s.` : r.error });
    } catch {
      setState({ busy: false, ok: false, text: "Couldn't reach the app. Check your connection." });
    }
  }
  return (
    <div className="mt-2 space-y-2">
      <Button variant="secondary" size="sm" onClick={run} disabled={state.busy}>
        {state.busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {state.busy ? "Testing…" : "Test the AI reader"}
      </Button>
      {state.text && (
        <p role="status" className={`flex gap-1.5 text-sm ${state.ok ? "text-emerald-700" : "text-rose-700"}`}>
          {state.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
          {state.text}
        </p>
      )}
    </div>
  );
}
