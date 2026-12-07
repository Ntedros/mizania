/**
 * A signed cookie that says "this browser entered the right PIN". Web Crypto, so middleware can check it too.
 * Mizania is for one small business, so a shared PIN keeps it simple. Swap in real accounts when more people use it.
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

export async function signSession(now = Date.now()) {
  const body = b64(enc.encode(JSON.stringify({ exp: now + SESSION_DAYS * 864e5 })));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await key(), enc.encode(body)));
  return `${body}.${b64(sig)}`;
}

export async function verifySession(token: string | undefined, now = Date.now()) {
  if (!token) return false;
  const [body, sig] = token.split(".");
  if (!body || !sig) return false;
  try {
    if (!(await crypto.subtle.verify("HMAC", await key(), unb64(sig) as BufferSource, enc.encode(body)))) return false;
    const p = JSON.parse(new TextDecoder().decode(unb64(body))) as { exp: number };
    return typeof p.exp === "number" && p.exp > now;
  } catch {
    return false;
  }
}

/** Compares two strings in constant time, so the PIN can't be guessed from response timing. */
export function sameString(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
