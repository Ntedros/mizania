import "server-only";
import { sql } from "@/lib/db";
import type { GoogleUser } from "@/lib/google";

/** Emails in OWNER_EMAILS join business 1, the original shop, and see its receipts. */
export function ownerEmails() {
  return (process.env.OWNER_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}
/** New people get their own business only when sign-ups are open. Off by default, so strangers can't use the AI on your bill. */
export const signupsOpen = () => process.env.ALLOW_SIGNUPS === "true";

export type Account = { uid: number; bid: number } | { error: string };

/** Finds or creates the person and their business after Google says who they are. */
export async function accountFor(g: GoogleUser): Promise<Account> {
  const [known] = await sql<{ id: number; business_id: number }[]>`
    update users set email = ${g.email}, name = ${g.name}, last_login_at = now() where google_sub = ${g.sub} returning id, business_id`;
  if (known) return { uid: known.id, bid: known.business_id };

  const owner = ownerEmails().includes(g.email);
  if (!owner && !signupsOpen()) return { error: "Mizania isn't open for new accounts yet. Ask the owner to add your email." };

  return sql.begin(async (tx) => {
    let bid = 1;
    if (!owner) {
      const [b] = await tx<{ id: number }[]>`insert into businesses (name) values (${g.name ? `${g.name}'s business` : "My business"}) returning id`;
      bid = b.id;
    }
    // on conflict covers two sign-ins racing each other on a first visit.
    const [u] = await tx<{ id: number; business_id: number }[]>`
      insert into users (google_sub, email, name, business_id) values (${g.sub}, ${g.email}, ${g.name}, ${bid})
      on conflict (google_sub) do update set last_login_at = now() returning id, business_id`;
    return { uid: u.id, bid: u.business_id };
  });
}

/** Name and email for the sidebar. */
export async function whoIs(uid: number | null) {
  if (uid == null) return { label: "Shop PIN" };
  const [u] = await sql<{ email: string; name: string | null }[]>`select email, name from users where id = ${uid}`;
  return { label: u?.name || u?.email || "Signed in", email: u?.email };
}
