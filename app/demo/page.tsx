import { Overview } from "@/components/overview";
import { DEMO_MONTH, demoList, demoSummary } from "@/lib/demo/data";
import { isMonth, monthRange } from "@/lib/period";

export default async function DemoHome({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const sp = await searchParams;
  const month = isMonth(sp.month) && sp.month <= DEMO_MONTH ? sp.month : DEMO_MONTH;
  const { from, to } = monthRange(month);
  return <Overview base="/demo" month={month} thisMonth={DEMO_MONTH} summary={demoSummary(from, to)} toReview={demoList({ status: "review" })} recent={demoList({ status: "saved", from, to }).slice(0, 8)} />;
}
