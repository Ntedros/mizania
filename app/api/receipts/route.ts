import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { takeRead } from "@/lib/limits";
import { MAX_IMAGE_BYTES, sniffImage } from "@/lib/receipt/image";
import { ReadError, readReceipt } from "@/lib/receipt/extract";
import { createReceipt, storeFailure, storeRead } from "@/lib/receipt/store";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Takes one photo (already shrunk in the browser), saves it, then asks the AI to read it. */
export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("image");
  if (!(file instanceof File)) {
    if (form?.get("manual") === "1") return NextResponse.json({ id: await createReceipt(s.bid, null) });
    return NextResponse.json({ error: "No photo was sent." }, { status: 400 });
  }
  if (file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "That file is over 4 MB. Photos are shrunk for you; for a big PDF, save a smaller copy first." }, { status: 413 });
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = sniffImage(bytes);
  if (!mime) return NextResponse.json({ error: "That file isn't a photo or PDF. Use a JPEG, PNG, WebP or PDF." }, { status: 415 });
  const dim = (k: string) => {
    const n = Number(form?.get(k));
    return Number.isInteger(n) && n > 0 && n < 20000 ? n : null;
  };

  const id = await createReceipt(s.bid, { bytes, mime, width: dim("width"), height: dim("height") });
  // The photo is always kept. Over the daily limit, the AI isn't called and the receipt waits to be typed in.
  const allowed = await takeRead(s.bid);
  if (!allowed.ok) {
    await storeFailure(s.bid, id, allowed.error);
    return NextResponse.json({ id });
  }
  try {
    const { read, ms, model } = await readReceipt({ base64: bytes.toString("base64"), mime });
    await storeRead(s.bid, id, read, model, ms);
  } catch (e) {
    if (!(e instanceof ReadError)) console.error("[receipts] reading failed:", e);
    await storeFailure(s.bid, id, e instanceof ReadError ? e.message : "Something went wrong reading this receipt. You can type it in by hand.");
  }
  return NextResponse.json({ id });
}
