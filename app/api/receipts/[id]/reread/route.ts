import { NextResponse } from "next/server";
import { isSignedIn } from "@/lib/auth";
import { ReadError, readReceipt } from "@/lib/receipt/extract";
import { getImageBase64, storeFailure, storeRead } from "@/lib/receipt/store";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Reads the same photo again, replacing what's in the form. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isSignedIn())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const id = Number((await params).id);
  const img = Number.isInteger(id) ? await getImageBase64(id) : null;
  if (!img) return NextResponse.json({ error: "There's no photo to read." }, { status: 404 });
  try {
    const { read, ms, model } = await readReceipt(img);
    await storeRead(id, read, model, ms);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (!(e instanceof ReadError)) console.error("[receipts] reading failed:", e);
    const msg = e instanceof ReadError ? e.message : "Something went wrong reading this receipt.";
    await storeFailure(id, msg);
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
