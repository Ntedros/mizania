import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BadgeCheck, Calculator, Camera, ChartColumn, Check, FolderArchive, History, Menu, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import { PLANS } from "@/lib/plans";

export const metadata = {
  title: { absolute: "Mizania · Receipts in, books ready" },
  description: "Snap a receipt. Mizania reads it, checks the math and the GST, and keeps your books ready for your accountant. Built for Canadian small businesses.",
  robots: { index: true, follow: true },
};

const FEATURES = [
  { icon: Camera, title: "Snap it, done", text: "Take a photo or upload the PDF invoice. The AI reads the vendor, date, items and every tax line in seconds." },
  { icon: Calculator, title: "Checks the math", text: "Totals that don't add up, tax charged at the wrong rate, a receipt scanned twice. Caught before it reaches your books." },
  { icon: BadgeCheck, title: "Ready for the CRA", text: "Flags receipts missing the supplier's GST number, so you never lose a GST credit you were owed." },
  { icon: History, title: "Learns your vendors", text: "File a supplier once and Mizania remembers the category, card and GST number for next time." },
  { icon: ChartColumn, title: "See where money goes", text: "Spending by month and category, GST by quarter, and an item price tracker that spots rising costs." },
  { icon: FolderArchive, title: "One zip for your accountant", text: "Excel with live totals, plus every receipt photo named by date and vendor. Hand it over and you're done." },
];

const STEPS = [
  { n: "1", title: "Snap", text: "Photograph the receipt, or a few in a row." },
  { n: "2", title: "Check", text: "Mizania reads it and flags anything off. You confirm." },
  { n: "3", title: "Done", text: "It's in your books, your reports and your export." },
];

const FAQ = [
  { q: "Do I still need an accountant?", a: "Yes. Mizania keeps clean, complete records so your accountant spends less time (and charges you less) sorting receipts." },
  { q: "What if the AI reads something wrong?", a: "Nothing is saved until you check it. The photo sits beside every field, and the checks point out what to look at." },
  { q: "How long are receipts kept?", a: "As long as your account is open. The CRA asks businesses to keep records for six years, so Mizania never deletes them on its own." },
  { q: "Which taxes does it understand?", a: "GST and PST today, with Manitoba rates built in. More provinces, including HST and QST, are on the way." },
  { q: "Can I try it first?", a: "Yes. The live demo has a full year of sample receipts. No sign-up, and nothing you do there is saved." },
];

/** Public landing page. Mobile-first: everything stacks, then opens into columns from 768px. */
export default function Landing() {
  return (
    <div className="min-h-dvh bg-white text-ink">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-4 md:px-8">
          <Link href="/" className="flex min-h-11 items-center gap-2.5 text-[17px] font-semibold tracking-tight">
            <Logo className="h-8 w-8" />
            Mizania
          </Link>
          <nav aria-label="Sections" className="hidden items-center gap-1 text-sm font-medium text-slate-600 md:flex">
            {[
              ["#features", "Features"],
              ["#how", "How it works"],
              ["#pricing", "Pricing"],
              ["#faq", "FAQ"],
            ].map(([h, l]) => (
              <a key={h} href={h} className="flex min-h-11 items-center rounded-lg px-3 hover:text-ink">
                {l}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/login" className="hidden min-h-11 items-center rounded-full px-4 text-sm font-semibold text-slate-700 hover:text-ink sm:flex">
              Sign in
            </Link>
            <Link href="/demo" className="flex min-h-11 items-center gap-1.5 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-ink-700">
              Try the demo
            </Link>
            {/* Phones: section links behind a disclosure, never behind hover. */}
            <details className="group relative md:hidden">
              <summary className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-full border border-line [&::-webkit-details-marker]:hidden" aria-label="Menu">
                <Menu className="h-5 w-5" aria-hidden />
              </summary>
              <div className="absolute right-0 top-14 w-56 rounded-2xl border border-line bg-white p-2 shadow-pop">
                {[
                  ["#features", "Features"],
                  ["#how", "How it works"],
                  ["#pricing", "Pricing"],
                  ["#faq", "FAQ"],
                  ["/login", "Sign in"],
                ].map(([h, l]) => (
                  <a key={h} href={h} className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium hover:bg-slate-100">
                    {l}
                  </a>
                ))}
              </div>
            </details>
          </div>
        </div>
      </header>

      <main>
        {/* Hero: stacked on phones, two columns from 768px with a slight lean toward the product. */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute -top-40 right-[-10%] h-[520px] w-[520px] rounded-full bg-brand-200/40 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -left-40 top-40 h-[420px] w-[420px] rounded-full bg-gold-300/25 blur-3xl" />
          <div className="relative mx-auto grid max-w-[1200px] gap-10 px-4 py-[clamp(2.5rem,1rem+5vw,6rem)] md:grid-cols-[1fr_1.15fr] md:items-center md:gap-12 md:px-8">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-[13px] font-medium text-slate-700 shadow-card">
                <Sparkles className="h-3.5 w-3.5 text-brand-600" aria-hidden /> AI bookkeeping for small business
              </p>
              <h1 className="mt-5 text-[clamp(2.5rem,1.6rem+3.6vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em]">
                Snap a receipt.
                <br />
                <span className="text-brand-600">Your books are done.</span>
              </h1>
              <p className="mt-5 max-w-[46ch] text-[17px] leading-relaxed text-slate-600">
                Mizania reads every receipt, checks the math and the GST, and keeps everything ready for tax time. No typing, no shoebox, no lost credits.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/demo" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-6 text-[15px] font-semibold text-white shadow-sm hover:bg-ink-700">
                  Try the live demo <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <a href="#pricing" className="inline-flex min-h-12 items-center rounded-full border border-line bg-white px-6 text-[15px] font-semibold hover:border-slate-300">
                  See pricing
                </a>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
                {["Free live demo, no sign-up", "Built for Canadian GST", "Made in Winnipeg"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5">
                    <Check className="h-4 w-4 text-brand-600" aria-hidden /> {t}
                  </li>
                ))}
              </ul>
            </div>

            {/* The real product, not an illustration. */}
            {/* Phones get the phone screen: a desktop screenshot would be too small to read. */}
            <div className="mx-auto w-[min(72%,280px)] overflow-hidden rounded-[28px] border-[5px] border-ink bg-ink shadow-[0_30px_60px_-20px_rgb(14_17_22/0.45)] sm:hidden">
              <Image src="/marketing/phone-review.webp" alt="Reviewing a scanned receipt on a phone" width={390} height={844} priority className="aspect-[390/760] w-full object-cover object-top" />
            </div>
            <div className="relative hidden sm:block">
              <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_30px_80px_-20px_rgb(14_17_22/0.35)]">
                <div className="flex h-8 items-center gap-1.5 border-b border-line bg-slate-50 px-3" aria-hidden>
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                </div>
                <Image src="/marketing/app-home.webp" alt="Mizania's home screen: this month's spending, GST to claim and receipts waiting for review" width={1440} height={900} priority className="aspect-[16/10] w-full object-cover object-left-top" />
              </div>
              <div className="absolute -bottom-8 -left-4 w-[34%] overflow-hidden rounded-[22px] border-4 border-ink bg-ink shadow-pop md:-left-10">
                <Image src="/marketing/phone-review.webp" alt="Reviewing a scanned receipt on a phone" width={390} height={844} className="aspect-[390/700] w-full object-cover object-top" />
              </div>
            </div>
          </div>
        </section>

        <section aria-label="At a glance" className="border-y border-line bg-canvas">
          <dl className="mx-auto grid max-w-[1200px] grid-cols-2 gap-px px-4 md:grid-cols-4 md:px-8">
            {[
              ["Seconds", "to read a receipt"],
              ["0", "receipts typed by hand"],
              ["6 years", "of records, kept for you"],
              ["1 zip", "for your accountant"],
            ].map(([v, l]) => (
              <div key={l} className="py-6 md:py-8">
                <dt className="sr-only">{l}</dt>
                <dd className="figure text-2xl font-semibold md:text-3xl">{v}</dd>
                <dd className="mt-1 text-sm text-muted">{l}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="features" className="mx-auto max-w-[1200px] scroll-mt-20 px-4 py-[clamp(3rem,1.5rem+5vw,7rem)] md:px-8">
          <div className="max-w-[40rem]">
            <p className="text-sm font-semibold text-brand-600">Features</p>
            <h2 className="mt-2 text-[clamp(1.75rem,1.2rem+2vw,2.75rem)] font-semibold leading-tight tracking-[-0.025em]">Everything a shoebox of receipts should have been.</h2>
          </div>
          {/* Card grid with no breakpoints: as many 280px+ columns as fit. */}
          <div className="mt-10 grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-4 md:gap-6">
            {FEATURES.map((f) => (
              <div key={f.title} className="grid grid-cols-[auto_1fr] gap-4 rounded-2xl border border-line bg-white p-5 shadow-card sm:block sm:p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink text-white">
                  <f.icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h3 className="text-lg font-semibold tracking-tight sm:mt-5">{f.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600 sm:mt-2">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="how" className="scroll-mt-20 bg-ink text-white">
          <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-[clamp(3rem,1.5rem+5vw,7rem)] md:grid-cols-[1fr_1.15fr] md:items-center md:gap-16 md:px-8">
            <div>
              <p className="text-sm font-semibold text-brand-300">How it works</p>
              <h2 className="mt-2 text-[clamp(1.75rem,1.2rem+2vw,2.75rem)] font-semibold leading-tight tracking-[-0.025em]">Three taps from receipt to books.</h2>
              <ol className="mt-8 space-y-6">
                {STEPS.map((s) => (
                  <li key={s.n} className="grid grid-cols-[auto_1fr] gap-4">
                    <span className="figure grid h-11 w-11 place-items-center rounded-full bg-white/10 text-lg font-semibold text-gold-300">{s.n}</span>
                    <div>
                      <p className="text-lg font-semibold">{s.title}</p>
                      <p className="mt-1 text-slate-400">{s.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="overflow-hidden rounded-2xl border border-white/10 shadow-pop">
              <Image src="/marketing/app-review.webp" alt="The review screen: the receipt photo beside the fields the AI read, with a warning that the total doesn't add up" width={1440} height={900} className="aspect-[16/10] w-full object-cover object-left-top" />
            </div>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-[1200px] scroll-mt-20 px-4 py-[clamp(3rem,1.5rem+5vw,7rem)] md:px-8">
          <div className="mx-auto max-w-[40rem] text-center">
            <p className="text-sm font-semibold text-brand-600">Pricing</p>
            <h2 className="mt-2 text-[clamp(1.75rem,1.2rem+2vw,2.75rem)] font-semibold leading-tight tracking-[-0.025em]">Pay for what you scan.</h2>
            <p className="mt-3 text-slate-600">Every plan starts with a 14-day free trial. Change or cancel any time. Prices in CAD.</p>
            <p className="mt-4 inline-flex rounded-full bg-gold-300/40 px-3 py-1 text-[13px] font-semibold text-ink">Sign-ups open soon. Try the demo today.</p>
          </div>
          <div className="mt-10 grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-4 md:gap-6">
            {PLANS.map((p) => (
              <div key={p.id} className={`relative flex flex-col rounded-3xl border p-7 ${p.featured ? "border-ink bg-ink text-white shadow-pop" : "border-line bg-white shadow-card"}`}>
                {p.featured && <span className="absolute -top-3 left-7 rounded-full bg-gold-400 px-3 py-1 text-xs font-semibold text-ink">Most popular</span>}
                <h3 className="text-lg font-semibold">{p.name}</h3>
                <p className={`mt-1 text-sm ${p.featured ? "text-slate-400" : "text-muted"}`}>{p.blurb}</p>
                <p className="mt-6 flex items-baseline gap-1">
                  <span className="figure text-5xl font-semibold">${p.price}</span>
                  <span className={p.featured ? "text-slate-400" : "text-muted"}>/month</span>
                </p>
                <ul className="mt-6 flex-1 space-y-3 text-[15px]">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2.5">
                      <Check className={`mt-0.5 h-4 w-4 shrink-0 ${p.featured ? "text-brand-300" : "text-brand-600"}`} aria-hidden />
                      {f}
                    </li>
                  ))}
                </ul>
                <Link href="/demo" className={`mt-8 flex min-h-12 items-center justify-center rounded-full text-[15px] font-semibold ${p.featured ? "bg-white text-ink hover:bg-slate-100" : "bg-ink text-white hover:bg-ink-700"}`}>
                  Try the demo
                </Link>
              </div>
            ))}
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 border-t border-line bg-canvas">
          <div className="mx-auto max-w-[65ch] px-4 py-[clamp(3rem,1.5rem+5vw,7rem)]">
            <h2 className="text-center text-[clamp(1.75rem,1.2rem+2vw,2.75rem)] font-semibold tracking-[-0.025em]">Questions</h2>
            <div className="mt-8 divide-y divide-line rounded-2xl border border-line bg-white">
              {FAQ.map((f) => (
                <details key={f.q} className="group px-5">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden className="text-xl text-slate-400 transition group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="pb-5 text-slate-600">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 py-[clamp(3rem,1.5rem+5vw,6rem)]">
          <div className="relative mx-auto max-w-[1200px] overflow-hidden rounded-3xl bg-ink px-6 py-14 text-center text-white md:px-12">
            <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-brand-500/25 blur-3xl" />
            <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-10 h-64 w-64 rounded-full bg-gold-400/15 blur-3xl" />
            <ShieldCheck className="relative mx-auto h-10 w-10 text-brand-300" aria-hidden />
            <h2 className="relative mx-auto mt-4 max-w-[22ch] text-[clamp(1.75rem,1.2rem+2vw,2.75rem)] font-semibold leading-tight tracking-[-0.025em]">Stop losing receipts. Start keeping credits.</h2>
            <Link href="/demo" className="relative mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-ink hover:bg-slate-100">
              Try the live demo <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-4 px-4 py-8 text-sm text-muted md:px-8">
          <span className="flex items-center gap-2 font-semibold text-ink">
            <Logo className="h-6 w-6" /> Mizania
          </span>
          <span>Made in Winnipeg, Manitoba.</span>
          <span className="ml-auto flex gap-4">
            <Link href="/demo" className="hover:text-ink">
              Demo
            </Link>
            <Link href="/login" className="hover:text-ink">
              Sign in
            </Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
