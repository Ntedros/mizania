import { buildCsv, buildXlsx, EXT, exportName, packageFileName } from "./export";
import type { Receipt } from "./types";

export async function fileResponse(rows: Receipt[], f: { from?: string; to?: string }, format: string | undefined, fileUrl?: (r: Receipt) => string) {
  // The accountant package: the browser fetches this list, then each file, and zips them itself.
  if (format === "files" && fileUrl)
    return Response.json({
      name: exportName(f, "zip").replace("receipts", "package"),
      files: rows.filter((r) => r.has_image).map((r) => ({ id: r.id, name: packageFileName(r, EXT[r.image_mime ?? "image/jpeg"] ?? "jpg"), url: fileUrl(r) })),
    });
  if (format === "csv")
    return new Response(buildCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${exportName(f, "csv")}"`, "Cache-Control": "no-store" } });
  const title = `Receipts ${f.from ?? "from the start"} to ${f.to ?? "today"}`;
  return new Response(new Uint8Array(await buildXlsx(rows, title)), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${exportName(f, "xlsx")}"`, "Cache-Control": "no-store" },
  });
}
