import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_DAYS, signSession, type Session } from "@/lib/session";

/** Only paths inside Mizania, never another site. */
export const safeNext = (next: unknown) => (typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/app");

export async function setSessionCookie(who: Session) {
  (await cookies()).set(SESSION_COOKIE, await signSession(who), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

/** Sign-in problems travel to the login page as a code, never as text, so a link can't put words on the page. */
export const SIGN_IN_ERRORS = {
  cancelled: "Google sign-in was cancelled.",
  expired: "That sign-in took too long. Try again.",
  closed: "Mizania isn't open for new accounts yet. Ask the owner to add your email.",
  unverified: "Verify your email with Google first, then sign in.",
  google: "Google didn't complete the sign-in. Try again.",
  failed: "Something went wrong signing you in. Try again.",
  "google-off": "Google sign-in isn't set up yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Vercel.",
} as const;
export type SignInErrorCode = keyof typeof SIGN_IN_ERRORS;
