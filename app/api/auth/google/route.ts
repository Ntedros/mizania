import { NextResponse } from "next/server";
import { GOOGLE_COOKIE, authorizeUrl, callbackUrl, googleReady, pkceChallenge, randomToken } from "@/lib/google";
import { safeNext } from "@/lib/sign-in";

export const runtime = "nodejs";

/** Step 1: send the person to Google, with a one-time state and PKCE secret kept in a short-lived cookie. */
export async function GET(req: Request) {
  if (!googleReady()) return NextResponse.redirect(new URL("/login?error=google-off", req.url));
  const state = randomToken();
  const verifier = randomToken();
  const next = safeNext(new URL(req.url).searchParams.get("next"));
  const res = NextResponse.redirect(authorizeUrl({ redirectUri: callbackUrl(req), state, challenge: await pkceChallenge(verifier) }));
  res.cookies.set(GOOGLE_COOKIE, JSON.stringify({ state, verifier, next }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 600,
  });
  return res;
}
