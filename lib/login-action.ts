"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, sameString, sessionReady } from "@/lib/session";
import { pinFailed, pinLocked, pinSucceeded } from "@/lib/limits";
import { safeNext, setSessionCookie } from "@/lib/sign-in";

/**
 * The shop PIN: optional, for a shared tablet at the counter. It opens business 1 only.
 * Leave APP_PIN unset to turn it off and use Google sign-in alone.
 */
export async function loginAction(_prev: { error?: string } | null, form: FormData) {
  const pin = String(form.get("pin") ?? "").trim();
  const real = process.env.APP_PIN;
  if (!real) return { error: "The shop PIN is turned off. Sign in with Google." };
  if (!sessionReady()) return { error: "Setup problem: SESSION_SECRET in Vercel must be at least 32 characters. Fix it there, then redeploy." };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (await pinLocked(ip)) return { error: "Too many wrong tries. Wait 15 minutes, or sign in with Google." };
  if (!sameString(pin, real)) {
    await pinFailed(ip);
    await new Promise((r) => setTimeout(r, 400));
    return { error: "That PIN didn't work." };
  }
  await pinSucceeded(ip);
  await setSessionCookie({ uid: null, bid: 1 });
  redirect(safeNext(form.get("next")));
}

export async function logoutAction() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
