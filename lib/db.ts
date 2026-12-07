import "server-only";
import postgres from "postgres";

const g = globalThis as unknown as { __sql?: postgres.Sql };

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  return postgres(url, {
    max: 5,
    prepare: false, // safe behind Supabase's connection pooler
    idle_timeout: 20,
    types: {
      // Dates stay as "YYYY-MM-DD" text, so a receipt never moves a day because of time zones.
      date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
      // Money comes back as a number with cents, not a string.
      numeric: { to: 1700, from: [1700], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
    },
  });
}

export const sql: postgres.Sql = new Proxy(function () {} as unknown as postgres.Sql, {
  get(_t, p) {
    g.__sql ??= connect();
    return Reflect.get(g.__sql, p);
  },
  apply(_t, thisArg, args) {
    g.__sql ??= connect();
    return Reflect.apply(g.__sql as unknown as (...a: unknown[]) => unknown, thisArg, args);
  },
}) as postgres.Sql;
