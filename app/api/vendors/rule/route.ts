import { NextResponse } from "next/server";
import { isSignedIn } from "@/lib/auth";
import { getRule } from "@/lib/receipt/store";

/** What Mizania remembers about a vendor, for filling in a receipt typed by hand. */
export async function GET(req: Request) {
  if (!(await isSignedIn())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const name = new URL(req.url).searchParams.get("name")?.slice(0, 120) ?? "";
  return NextResponse.json({ rule: await getRule(name) });
}
