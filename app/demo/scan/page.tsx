import { PageHeader } from "@/components/ui";
import { DemoScanner } from "@/components/scan/demo-scanner";
import { demoReceipts } from "@/lib/demo/data";

export const metadata = { title: "Scan" };

export default function DemoScan() {
  const samples = [101, 105, 103].map((id) => demoReceipts.find((r) => r.id === id)!).map((r) => ({ id: r.id, vendor: r.vendor ?? "" }));
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Scan receipts" sub="The AI reads each one. You check it before it goes in the books." />
      <DemoScanner samples={samples} />
    </div>
  );
}
