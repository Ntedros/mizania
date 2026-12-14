import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Runs against a real Postgres (CI starts one and runs db:setup first). Skipped when DATABASE_URL isn't set.
 * Proves the things that matter for money and privacy: businesses can't see each other, and the caps hold.
 */
const on = Boolean(process.env.DATABASE_URL);

describe.skipIf(!on)("database", async () => {
  const { sql } = await import("@/lib/db");
  const store = await import("@/lib/receipt/store");
  const limits = await import("@/lib/limits");
  const accounts = await import("@/lib/accounts");
  const run = Date.now().toString(36);
  let a = 0;
  let b = 0;

  beforeAll(async () => {
    [{ id: a }] = await sql<{ id: number }[]>`insert into businesses (name) values (${"Test A " + run}) returning id`;
    [{ id: b }] = await sql<{ id: number }[]>`insert into businesses (name) values (${"Test B " + run}) returning id`;
  });
  afterAll(async () => {
    await sql`delete from receipts where business_id in (${a}, ${b})`;
    await sql`delete from vendor_rules where business_id in (${a}, ${b})`;
    await sql`delete from users where business_id in (${a}, ${b}) or google_sub like ${"test-" + run + "%"}`;
    await sql`delete from businesses where id in (${a}, ${b}) or name like ${"%" + run + "%"}`;
    await sql`delete from login_attempts where key like ${"ip:test-" + run + "%"}`;
    await sql.end();
  });

  it("keeps each business's receipts to itself", async () => {
    const id = await store.createReceipt(a, null);
    expect(await store.getReceipt(a, id)).not.toBeNull();
    expect(await store.getReceipt(b, id)).toBeNull();
    expect((await store.listReceipts(b)).some((r) => r.id === id)).toBe(false);
    // B can't change or delete A's receipt either.
    expect(await store.saveFields(b, id, { ...(await import("@/lib/receipt/types")).EMPTY, vendor: "Hijack" }, false)).toBe(false);
    await store.deleteReceipt(b, id);
    expect(await store.getReceipt(a, id)).not.toBeNull();
  });

  it("caps AI reads per business per day, even when many arrive at once", async () => {
    process.env.DAILY_READ_LIMIT = "3";
    const results = await Promise.all(Array.from({ length: 10 }, () => limits.takeRead(a)));
    expect(results.filter((r) => r.ok)).toHaveLength(3);
    expect((await limits.readsToday(a)).used).toBe(3);
    // Another business has its own count.
    expect((await limits.takeRead(b)).ok).toBe(true);
    delete process.env.DAILY_READ_LIMIT;
  });

  it("locks the PIN after 5 wrong tries from one address, and a success clears it", async () => {
    const ip = `test-${run}`;
    for (let i = 0; i < 4; i++) await limits.pinFailed(ip);
    expect(await limits.pinLocked(ip)).toBe(false);
    await limits.pinFailed(ip);
    expect(await limits.pinLocked(ip)).toBe(true);
    await limits.pinSucceeded(ip);
    expect(await limits.pinLocked(ip)).toBe(false);
    // Keep the shared "all" count from these tries out of later runs.
    await sql`update login_attempts set fails = greatest(fails - 5, 0) where key = 'all'`;
  });

  it("only lets owners and, when open, new sign-ups in", async () => {
    process.env.OWNER_EMAILS = `owner-${run}@example.com`;
    delete process.env.ALLOW_SIGNUPS;
    const owner = await accounts.accountFor({ sub: `test-${run}-1`, email: `owner-${run}@example.com`, name: "Owner" });
    expect(owner).toMatchObject({ bid: 1 });
    expect(await accounts.accountFor({ sub: `test-${run}-2`, email: `stranger-${run}@example.com`, name: null })).toHaveProperty("error");
    process.env.ALLOW_SIGNUPS = "true";
    const fresh = await accounts.accountFor({ sub: `test-${run}-3`, email: `new-${run}@example.com`, name: `New ${run}` });
    expect("bid" in fresh && fresh.bid).not.toBe(1);
    // Signing in again finds the same business.
    expect(await accounts.accountFor({ sub: `test-${run}-3`, email: `new-${run}@example.com`, name: `New ${run}` })).toEqual(fresh);
    delete process.env.ALLOW_SIGNUPS;
    delete process.env.OWNER_EMAILS;
  });
});
