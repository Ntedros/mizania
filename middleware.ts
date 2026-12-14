import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "./lib/session";

/** Everything is private except the landing page, sign-in (PIN and Google), the public demo and the health check. */
export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname === "/" || pathname === "/login" || pathname.startsWith("/demo") || pathname.startsWith("/api/demo") || pathname.startsWith("/api/auth/") || pathname === "/api/health") return NextResponse.next();
  if (await verifySession(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const url = new URL("/login", req.url);
  if (pathname !== "/app") url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|demo-receipts|marketing|icons|sw.js|offline.html|manifest.webmanifest|robots.txt).*)"] };
