import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { GOOGLE_COOKIE, GoogleError, callbackUrl, exchangeCode } from "@/lib/google";
import { accountFor } from "@/lib/accounts";
import { safeNext, setSessionCookie, type SignInErrorCode } from "@/lib/sign-in";

export const runtime = "nodejs";

/** Step 2: Google sends the person back with a code. Check the state, trade the code, then sign them in. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const jar = await cookies();
  const raw = jar.get(GOOGLE_COOKIE)?.value;
  jar.delete({ name: GOOGLE_COOKIE, path: "/api/auth/google" });
  const fail = (code: SignInErrorCode) => NextResponse.redirect(new URL(`/login?error=${code}`, req.url));

  if (url.searchParams.get("error")) return fail("cancelled");
  let saved: { state?: string; verifier?: string; next?: string } = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch {}
  const code = url.searchParams.get("code");
  if (!code || !saved.state || !saved.verifier || url.searchParams.get("state") !== saved.state) return fail("expired");

  try {
    const google = await exchangeCode({ code, verifier: saved.verifier, redirectUri: callbackUrl(req) });
    const account = await accountFor(google);
    if ("error" in account) return fail("closed");
    await setSessionCookie({ uid: account.uid, bid: account.bid });
    return NextResponse.redirect(new URL(safeNext(saved.next), req.url));
  } catch (e) {
    if (e instanceof GoogleError) return fail(e.code);
    console.error("[auth] google sign-in failed:", e);
    return fail("failed");
  }
}
