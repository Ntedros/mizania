import { Reports } from "@/components/reports";
import { analyze } from "@/lib/receipt/analysis";
import { listReceipts } from "@/lib/receipt/store";
import { monthRange, shiftMonth } from "@/lib/period";
import { today } from "@/lib/utils";

export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  const end = today().slice(0, 7);
  const rows = await listReceipts({ status: "saved", from: monthRange(shiftMonth(end, -11)).from }, 20000);
  return <Reports a={analyze(rows, end)} base="/app" />;
}
