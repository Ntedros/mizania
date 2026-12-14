import { getSession } from "@/lib/auth";
import { getImage } from "@/lib/receipt/store";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  if (!s) return new Response("Not signed in", { status: 401 });
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response("Not found", { status: 404 });
  const img = await getImage(s.bid, id);
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(img.bytes), {
    headers: { "Content-Type": img.mime, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff", "Content-Disposition": `inline; filename="receipt-${id}.${img.mime === "application/pdf" ? "pdf" : img.mime.split("/")[1]}"` },
  });
}
