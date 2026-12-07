import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

/** Server-side check for every page and action that touches real data. */
export async function requireSignedIn() {
  const ok = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!ok) redirect("/login");
}
export async function isSignedIn() {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}
