import { NextResponse } from "next/server";
import { isSignedIn } from "@/lib/auth";
import { checkReader } from "@/lib/receipt/extract";

export const runtime = "nodejs";

/** Settings' "Test the AI reader" button: one tiny call that proves the key, credit and model work. */
export async function POST() {
  if (!(await isSignedIn())) return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401 });
  return NextResponse.json(await checkReader());
}
