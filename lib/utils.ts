import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...c: ClassValue[]) => twMerge(clsx(c));

const cad = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" });
/** $1,234.50, or a dash when there's no amount. */
export const money = (n: number | null | undefined) => (n == null || Number.isNaN(n) ? "–" : cad.format(n));

/** "Dec 6, 2026" from "2026-12-06", without time zone surprises. */
export function day(d: string | null | undefined, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) {
  if (!d) return "No date";
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { ...opts, timeZone: "UTC" });
}

/** Today in Winnipeg, as YYYY-MM-DD. */
export function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Winnipeg", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
