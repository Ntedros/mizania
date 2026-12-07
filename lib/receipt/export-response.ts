import { buildCsv, buildXlsx, exportName } from "./export";

export async function fileResponse(rows: Parameters<typeof buildCsv>[0], f: { from?: string; to?: string }, format: string | undefined) {
  if (format === "csv")
    return new Response(buildCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${exportName(f, "csv")}"`, "Cache-Control": "no-store" } });
  const title = `Receipts ${f.from ?? "from the start"} to ${f.to ?? "today"}`;
  return new Response(new Uint8Array(await buildXlsx(rows, title)), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${exportName(f, "xlsx")}"`, "Cache-Control": "no-store" },
  });
}
