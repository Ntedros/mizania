import Link from "next/link";
import { Camera, ChartColumn, ListChecks, LayoutDashboard, Settings, LogOut, LogIn } from "lucide-react";
import { Logo } from "@/components/logo";
import { logoutAction } from "@/lib/login-action";
import { NavLink } from "./nav-link";

/**
 * One frame for the real app and the demo.
 * Phones: a slim top bar and a bottom tab bar where thumbs reach.
 * 768px and up: a page shell grid, a 248px sticky sidebar plus a main track of minmax(0, 1fr),
 * so a wide table scrolls inside its own box instead of pushing the page sideways.
 */
export function Shell({ base, demo = false, children }: { base: string; demo?: boolean; children: React.ReactNode }) {
  const nav = [
    { href: base, label: "Home", icon: LayoutDashboard, exact: true },
    { href: `${base}/scan`, label: "Scan", icon: Camera },
    { href: `${base}/receipts`, label: "Receipts", icon: ListChecks },
    { href: `${base}/reports`, label: "Reports", icon: ChartColumn },
    ...(demo ? [] : [{ href: `${base}/settings`, label: "Settings", icon: Settings }]),
  ];
  const signOut = (
    <form action={logoutAction}>
      <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-ink">
        <LogOut className="h-[18px] w-[18px]" aria-hidden />
        Sign out
      </button>
    </form>
  );

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[248px_minmax(0,1fr)]">
      {/* Sidebar: 768px and up. First in the DOM, so keyboard order matches what you see. */}
      <aside className="hidden border-r border-line bg-white md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:gap-6 md:p-4" aria-label="Sidebar">
        <Link href={base} className="flex min-h-11 items-center gap-2.5 px-2 text-[17px] font-semibold tracking-tight">
          <Logo className="h-8 w-8" />
          Mizania
        </Link>
        <Link href={`${base}/scan`} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-ink px-4 text-sm font-semibold text-white shadow-sm hover:bg-ink-700">
          <Camera className="h-4 w-4" aria-hidden /> Scan a receipt
        </Link>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {nav.map((n) => (
            <NavLink
              key={n.href}
              href={n.href}
              exact={n.exact}
              className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-ink aria-[current=page]:bg-slate-100 aria-[current=page]:text-ink aria-[current=page]:[&_svg]:text-brand-600"
            >
              <n.icon className="h-[18px] w-[18px]" aria-hidden />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          {demo ? (
            <div className="rounded-2xl bg-canvas p-4 text-sm">
              <p className="font-semibold">You&apos;re in the demo</p>
              <p className="mt-1 text-muted">Sample receipts. Nothing you do here is saved.</p>
              <Link href="/login" className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white text-sm font-semibold hover:border-slate-300">
                <LogIn className="h-4 w-4" aria-hidden /> Sign in
              </Link>
            </div>
          ) : (
            signOut
          )}
        </div>
      </aside>

      <div className="min-w-0 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
        {demo && (
          <div className="bg-ink px-4 py-2 text-center text-[13px] text-slate-300 md:hidden">
            Demo with sample receipts. Nothing is saved.{" "}
            <Link href="/login" className="font-semibold text-brand-300 underline-offset-4 hover:underline">
              Sign in
            </Link>
          </div>
        )}
        {/* Phone top bar. */}
        <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur md:hidden">
          <div className="flex h-14 items-center gap-3 px-4">
            <Link href={base} className="flex min-h-11 items-center gap-2 font-semibold tracking-tight">
              <Logo className="h-7 w-7" />
              Mizania
            </Link>
            {!demo && (
              <form action={logoutAction} className="ml-auto">
                <button type="submit" aria-label="Sign out" className="grid h-11 w-11 place-items-center rounded-xl text-slate-600 hover:bg-slate-100 hover:text-ink">
                  <LogOut className="h-5 w-5" aria-hidden />
                </button>
              </form>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-[clamp(1.5rem,0.5rem+2vw,2.75rem)]">{children}</main>
      </div>

      {/* Phone tab bar: the thumb zone. Hidden from 768px, where the sidebar takes over. */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
          {nav.map((n) => (
            <NavLink key={n.href} href={n.href} exact={n.exact} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500 aria-[current=page]:text-ink">
              <n.icon className="h-5 w-5" aria-hidden />
              {n.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
