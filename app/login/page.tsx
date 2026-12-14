import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";
import { googleReady } from "@/lib/google";
import { SIGN_IN_ERRORS, safeNext, type SignInErrorCode } from "@/lib/sign-in";

export const metadata = { title: "Sign in" };

const POINTS = ["Snap a receipt, the AI reads it", "Math and GST checked for you", "Excel ready for your accountant"];

export const dynamic = "force-dynamic";

/** Google's "G", in its own colours. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next: rawNext, error } = await searchParams;
  const next = safeNext(rawNext);
  const problem = error && error in SIGN_IN_ERRORS ? SIGN_IN_ERRORS[error as SignInErrorCode] : null;
  const pinOn = Boolean(process.env.APP_PIN);
  const googleOn = googleReady();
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
          <p className="mt-1 text-sm text-muted">Use your Google account to open your books.</p>
          {problem && (
            <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
              {problem}
            </p>
          )}
          <div className="mt-6">
            {googleOn ? (
              // A plain link, not next/link: it leaves for Google, and must never be prefetched.
              <a
                href={`/api/auth/google?next=${encodeURIComponent(next)}`}
                className="flex h-12 w-full items-center justify-center gap-3 rounded-full border border-line bg-white px-5 font-semibold text-ink shadow-card transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <GoogleMark />
                Continue with Google
              </a>
            ) : (
              <p className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-muted">{SIGN_IN_ERRORS["google-off"]}</p>
            )}
          </div>
          {pinOn && (
            <details className="group mt-6 rounded-2xl border border-line bg-white" open={!googleOn}>
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 text-sm font-medium text-ink">
                Use the shop PIN instead
                <ArrowRight className="h-4 w-4 text-slate-400 transition group-open:rotate-90" aria-hidden />
              </summary>
              <div className="px-4 pb-4">
                <LoginForm next={next} />
              </div>
            </details>
          )}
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
