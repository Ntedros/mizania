import { PageHeader } from "@/components/ui";
import { Scanner } from "@/components/scan/scanner";
import { hasReader } from "@/lib/receipt/extract";

export const metadata = { title: "Scan" };

export default function ScanPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Scan receipts" sub="The AI reads each one. You check it before it goes in the books." />
      <Scanner aiReady={hasReader()} />
    </div>
  );
}
