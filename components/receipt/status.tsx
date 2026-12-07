import { Badge, type Tone } from "@/components/ui";
import type { Receipt } from "@/lib/receipt/types";

const MAP: Record<Receipt["status"], [string, Tone]> = {
  reading: ["Reading", "brand"],
  review: ["To review", "amber"],
  saved: ["Saved", "green"],
  failed: ["Couldn't read", "red"],
};
export function StatusBadge({ status }: { status: Receipt["status"] }) {
  const [label, tone] = MAP[status];
  return <Badge tone={tone}>{label}</Badge>;
}
