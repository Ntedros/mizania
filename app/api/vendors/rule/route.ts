import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getRule } from "@/lib/receipt/store";

/** What Mizania remembers about a vendor, for filling in a receipt typed by hand. */
export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const name = new URL(req.url).searchParams.get("name")?.slice(0, 120) ?? "";
  return NextResponse.json({ rule: await getRule(s.bid, name) });
}
