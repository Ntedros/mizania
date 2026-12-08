"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_DAYS, sameString, sessionReady, signSession } from "@/lib/session";

// A small brake on PIN guessing: per server instance, which is enough for a one-shop app.
const tries = new Map<string, { n: number; until: number }>();

export async function loginAction(_prev: { error?: string } | null, form: FormData) {
  const pin = String(form.get("pin") ?? "").trim();
  const next = String(form.get("next") ?? "/app");
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const t = tries.get(ip);
  if (t && t.n >= 5 && t.until > Date.now()) return { error: "Too many tries. Wait 5 minutes and try again." };

  const real = process.env.APP_PIN;
  if (!real) return { error: "No PIN is set up yet. Add APP_PIN in Vercel, then redeploy." };
  if (!sessionReady()) return { error: "Setup problem: SESSION_SECRET in Vercel must be at least 32 characters. Fix it there, then redeploy." };
  if (!sameString(pin, real)) {
    tries.set(ip, { n: (t && t.until > Date.now() ? t.n : 0) + 1, until: Date.now() + 5 * 60_000 });
    await new Promise((r) => setTimeout(r, 400));
    return { error: "That PIN didn't work." };
  }
  tries.delete(ip);
  (await cookies()).set(SESSION_COOKIE, await signSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/app");
}

export async function logoutAction() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
