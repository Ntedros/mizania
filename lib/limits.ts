import "server-only";
import { sql } from "@/lib/db";

/**
 * Spend caps. Every AI read costs money, so each one is counted in the database before the AI is called.
 * Two caps: one per business, and one for the whole app, so a bug or a busy day can't run up a big bill.
 * The day turns over at midnight in TIME_ZONE (Winnipeg by default).
 */
const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};
export const dailyReadLimit = () => num(process.env.DAILY_READ_LIMIT, 100);
export const appDailyReadLimit = () => num(process.env.APP_DAILY_READ_LIMIT, 500);
const tz = () => process.env.TIME_ZONE || "America/Winnipeg";

export type ReadCheck = { ok: true } | { ok: false; error: string };

/** Counts one AI read for this business, or says why it can't happen today. */
export async function takeRead(bid: number): Promise<ReadCheck> {
  const day = sql`(now() at time zone ${tz()})::date`;
  const [all] = await sql<{ n: number }[]>`select coalesce(sum(reads), 0)::int as n from ai_usage where day = ${day}`;
  if (all.n >= appDailyReadLimit()) return { ok: false, error: "The AI reader is busy for today. Your photo is saved. Type it in, or read it again tomorrow." };
  // Adds one only while under the cap. No row back means the cap was already reached, even with many scans at once.
  const [row] = await sql<{ reads: number }[]>`
    insert into ai_usage (business_id, day, reads) values (${bid}, ${day}, 1)
    on conflict (business_id, day) do update set reads = ai_usage.reads + 1 where ai_usage.reads < ${dailyReadLimit()}
    returning reads`;
  if (!row) return { ok: false, error: `You've reached today's limit of ${dailyReadLimit()} AI reads. Your photo is saved. Type it in, or read it again tomorrow.` };
  return { ok: true };
}

/** Today's count, for the settings page. */
export async function readsToday(bid: number) {
  const [r] = await sql<{ n: number }[]>`select coalesce(sum(reads), 0)::int as n from ai_usage where business_id = ${bid} and day = (now() at time zone ${tz()})::date`;
  return { used: r.n, limit: dailyReadLimit() };
}

/**
 * Wrong PIN tries, in the database so restarts and extra servers share one count.
 * 5 wrong tries from one address in 15 minutes locks that address. 30 from everywhere locks the PIN for everyone,
 * which stops someone guessing from many addresses. Google sign-in still works during a lockout.
 */
const WINDOW = "15 minutes";
const PER_ADDRESS = 5;
const EVERYONE = 30;

export async function pinLocked(ip: string) {
  const rows = await sql<{ key: string; fails: number }[]>`
    select key, fails from login_attempts where key in (${"ip:" + ip}, ${"all"}) and window_start > now() - ${WINDOW}::interval`;
  return rows.some((r) => r.fails >= (r.key === "all" ? EVERYONE : PER_ADDRESS));
}

export async function pinFailed(ip: string) {
  for (const key of ["ip:" + ip, "all"]) {
    await sql`
      insert into login_attempts (key, fails, window_start) values (${key}, 1, now())
      on conflict (key) do update set
        fails = case when login_attempts.window_start <= now() - ${WINDOW}::interval then 1 else login_attempts.fails + 1 end,
        window_start = case when login_attempts.window_start <= now() - ${WINDOW}::interval then now() else login_attempts.window_start end`;
  }
}

export async function pinSucceeded(ip: string) {
  await sql`delete from login_attempts where key = ${"ip:" + ip}`;
}
