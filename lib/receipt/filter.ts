import { isDay } from "@/lib/period";
import { CATEGORIES } from "./categories";
import type { ListFilter } from "./store";

/** Reads list filters from the URL, dropping anything that isn't valid. */
export function readFilter(sp: Record<string, string | string[] | undefined>): ListFilter {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const status = one("status");
  const category = one("category");
  return {
    from: isDay(one("from")) ? one("from") : undefined,
    to: isDay(one("to")) ? one("to") : undefined,
    category: category && (CATEGORIES as readonly string[]).includes(category) ? category : undefined,
    status: status === "saved" || status === "review" || status === "failed" ? status : "all",
    q: one("q")?.slice(0, 80) || undefined,
  };
}
