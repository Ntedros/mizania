import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

const POINTS = ["Snap a receipt, the AI reads it", "Math and GST checked for you", "Excel ready for your accountant"];

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Dark panel: what Mizania is. On phones it shrinks to a header. */}
      <section className="relative overflow-hidden bg-ink px-6 py-8 text-white sm:px-10 lg:flex lg:flex-col lg:justify-between lg:py-12">
        <div aria-hidden className="pointer-events-none absolute -left-32 bottom-0 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-20 top-10 h-64 w-64 rounded-full bg-gold-400/10 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <Logo className="h-10 w-10 rounded-[11px] ring-1 ring-white/15" />
          <span className="text-lg font-semibold tracking-tight">Mizania</span>
        </div>
        <div className="relative mt-8 max-w-md lg:mt-0">
          <h1 className="text-3xl font-semibold leading-tight tracking-[-0.025em] sm:text-4xl lg:text-5xl">
            Receipts in.
            <br />
            <span className="text-brand-300">Books ready.</span>
          </h1>
          <ul className="mt-6 hidden space-y-3 text-slate-300 sm:block">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10">
                  <Check className="h-3.5 w-3.5 text-gold-300" aria-hidden />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-8 hidden text-sm text-slate-500 lg:block">Built for a Winnipeg restaurant. GST 5%, PST 7%.</p>
      </section>

      <section className="flex items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">Sign in</h2>
          <p className="mt-1 text-sm text-muted">Enter your PIN to open your books.</p>
          <div className="mt-6">
            <LoginForm next={next ?? "/app"} />
          </div>
          <Link href="/demo" className="group mt-8 flex items-center justify-between rounded-2xl border border-line bg-white p-4 text-sm shadow-card transition hover:border-slate-300">
            <span>
              <span className="block font-semibold text-ink">Just looking? Try the demo</span>
              <span className="mt-0.5 block text-muted">A year of sample receipts. Nothing is saved.</span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
          </Link>
        </div>
      </section>
    </main>
  );
}
