// Creates or updates the tables: node --env-file=.env.local scripts/db-setup.mjs [--demo]
import { readFileSync } from "node:fs";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Set DATABASE_URL first.");
  process.exit(1);
}
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
for (const f of ["db/schema.sql"]) {
  process.stdout.write(`Running ${f} ... `);
  await sql.unsafe(readFileSync(f, "utf8"));
  console.log("done");
}
await sql.end();
