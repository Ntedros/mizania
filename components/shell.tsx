import Link from "next/link";
import { Camera, ChartColumn, ListChecks, LayoutDashboard, Settings, LogOut } from "lucide-react";
import { Logo } from "@/components/logo";
import { logoutAction } from "@/lib/login-action";
import { NavLink } from "./nav-link";

/** One frame for the real app and the demo. The demo passes base="/demo" and gets a banner instead of sign-out. */
export function Shell({ base = "", demo = false, children }: { base?: string; demo?: boolean; children: React.ReactNode }) {
  const nav = [
    { href: base || "/", label: "Home", icon: LayoutDashboard, exact: true },
    { href: `${base}/scan`, label: "Scan", icon: Camera },
    { href: `${base}/receipts`, label: "Receipts", icon: ListChecks },
    { href: `${base}/reports`, label: "Reports", icon: ChartColumn },
    ...(demo ? [] : [{ href: "/settings", label: "Settings", icon: Settings }]),
  ];
  return (
    <div className="min-h-dvh pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-0">
      {demo && (
        <div className="bg-brand-900 px-4 py-2 text-center text-[13px] text-brand-50">
          Demo with sample receipts. Nothing you do here is saved.{" "}
          <Link href="/login" className="font-semibold text-saffron-300 underline-offset-4 hover:underline">
            Sign in
          </Link>
        </div>
      )}
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link href={nav[0].href} className="flex items-center gap-2 font-semibold tracking-tight">
            <Logo className="h-7 w-7" />
            Mizania
          </Link>
          <nav aria-label="Main" className="hidden gap-1 sm:flex">
            {nav.map((n) => (
              <NavLink key={n.href} href={n.href} exact={n.exact} className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-ink aria-[current=page]:bg-brand-50 aria-[current=page]:text-brand-800">
                {n.label}
              </NavLink>
            ))}
          </nav>
          {!demo && (
            <form action={logoutAction} className="ml-auto">
              <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-100 hover:text-ink">
                <LogOut className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
      {/* Phone tab bar: the scan button sits in the middle where a thumb lands. */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:hidden">
        <div className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
          {nav.map((n) => (
            <NavLink key={n.href} href={n.href} exact={n.exact} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-slate-500 aria-[current=page]:text-brand-700">
              <n.icon className="h-5 w-5" aria-hidden />
              {n.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
