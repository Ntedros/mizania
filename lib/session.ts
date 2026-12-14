/**
 * A signed cookie that says who signed in and which business's books they can open. Web Crypto, so middleware can check it too.
 * uid is null for the shop PIN, which always opens business 1.
 */
export const SESSION_COOKIE = "mizania_session";
export const SESSION_DAYS = 30;
const enc = new TextEncoder();

/** True when the cookie secret is usable. Lets sign-in explain a setup mistake instead of crashing. */
export function sessionReady() {
  const s = process.env.SESSION_SECRET;
  return Boolean(s && s.length >= 32) || process.env.NODE_ENV !== "production";
}

function secret() {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET must be at least 32 characters.");
  return "dev-only-secret-dev-only-secret-dev-only";
}
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const key = () => crypto.subtle.importKey("raw", enc.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

export type Session = { uid: number | null; bid: number };

export async function signSession(who: Session, now = Date.now()) {
  const body = b64(enc.encode(JSON.stringify({ exp: now + SESSION_DAYS * 864e5, uid: who.uid, bid: who.bid })));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await key(), enc.encode(body)));
  return `${body}.${b64(sig)}`;
}

/** The session, or null. Cookies from before accounts (no business in them) are turned away, so everyone signs in again once. */
export async function verifySession(token: string | undefined, now = Date.now()): Promise<Session | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  try {
    if (!(await crypto.subtle.verify("HMAC", await key(), unb64(sig) as BufferSource, enc.encode(body)))) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64(body))) as { exp?: unknown; uid?: unknown; bid?: unknown };
    if (typeof p.exp !== "number" || p.exp <= now) return null;
    if (!Number.isInteger(p.bid) || (p.bid as number) < 1) return null;
    if (p.uid !== null && !Number.isInteger(p.uid)) return null;
    return { uid: p.uid as number | null, bid: p.bid as number };
  } catch {
    return null;
  }
}

/** Compares two strings in constant time, so the PIN can't be guessed from response timing. */
export function sameString(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
