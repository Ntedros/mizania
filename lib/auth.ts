import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySession, type Session } from "@/lib/session";

/** Server-side check for every page and action that touches real data. Returns who is signed in and their business. */
export async function requireSignedIn(): Promise<Session> {
  const s = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s) redirect("/login");
  return s;
}
/** The session, or null. For API routes, which answer 401 instead of redirecting. */
export async function getSession(): Promise<Session | null> {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}
