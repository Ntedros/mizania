import { Overview } from "@/components/overview";
import { isMonth, monthRange } from "@/lib/period";
import { listReceipts, monthSummary } from "@/lib/receipt/store";
import { today } from "@/lib/utils";
import { requireSignedIn } from "@/lib/auth";

export default async function Home({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { bid } = await requireSignedIn();
  const sp = await searchParams;
  const thisMonth = today().slice(0, 7);
  const month = isMonth(sp.month) && sp.month <= thisMonth ? sp.month : thisMonth;
  const { from, to } = monthRange(month);
  const [summary, review, failed, saved] = await Promise.all([monthSummary(bid, from, to), listReceipts(bid, { status: "review" }, 20), listReceipts(bid, { status: "failed" }, 20), listReceipts(bid, { status: "saved", from, to }, 8)]);
  return <Overview base="/app" month={month} thisMonth={thisMonth} summary={summary} toReview={[...failed, ...review]} recent={saved} />;
}
