import Link from "next/link";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-3">
          <Logo className="h-11 w-11" />
          <div>
            <p className="text-xl font-semibold tracking-tight">Mizania</p>
            <p className="text-sm text-muted">Receipts in, books ready.</p>
          </div>
        </div>
        <LoginForm next={next ?? "/"} />
        <div className="mt-6 rounded-2xl border border-dashed border-brand-200 bg-brand-50/60 p-4 text-sm">
          <p className="font-medium text-brand-900">Just looking?</p>
          <p className="mt-1 text-brand-900/80">Try the demo. It has sample receipts already read, and nothing you do there is saved.</p>
          <Link href="/demo" className="mt-3 inline-flex font-semibold text-brand-700 underline-offset-4 hover:underline">
            Open the demo →
          </Link>
        </div>
      </div>
    </main>
  );
}
