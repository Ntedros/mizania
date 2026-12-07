import { Reports } from "@/components/reports";
import { analyze } from "@/lib/receipt/analysis";
import { DEMO_MONTH, demoList } from "@/lib/demo/data";

export const metadata = { title: "Reports" };

export default function DemoReports() {
  return <Reports a={analyze(demoList({ status: "saved" }), DEMO_MONTH)} base="/demo" />;
}
