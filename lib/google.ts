import "server-only";

/**
 * Sign in with Google (OpenID Connect, authorization code flow with PKCE).
 * The ID token comes straight from Google's token endpoint over HTTPS in exchange for a one-time code,
 * so its claims can be trusted without checking its signature (OpenID Connect Core, section 3.1.3.7).
 * We still check who it was issued for, who issued it, that it hasn't expired and that the email is verified.
 */
export const GOOGLE_COOKIE = "mizania_google";

/** A problem worth showing the person. Anything else gets a generic message. */
export class GoogleError extends Error {
  constructor(
    message: string,
    readonly code: "google" | "unverified" = "google",
  ) {
    super(message);
  }
}

export const googleReady = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

const b64url = (b: Uint8Array) => Buffer.from(b).toString("base64url");
export const randomToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
export async function pkceChallenge(verifier: string) {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

/** Where Google sends people back. APP_URL wins, so a preview deploy can't send codes somewhere unexpected. */
export function callbackUrl(req: Request) {
  const base = process.env.APP_URL?.replace(/\/+$/, "") || new URL(req.url).origin;
  return `${base}/api/auth/google/callback`;
}

export function authorizeUrl(o: { redirectUri: string; state: string; challenge: string }) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: o.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: o.state,
    code_challenge: o.challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return u.toString();
}

export type GoogleUser = { sub: string; email: string; name: string | null };

/** Trades the one-time code for the person's Google id, email and name. Throws a plain message on any problem. */
export async function exchangeCode(o: { code: string; verifier: string; redirectUri: string }): Promise<GoogleUser> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: o.code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: o.redirectUri,
      grant_type: "authorization_code",
      code_verifier: o.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new GoogleError("Google didn't accept the sign-in. Try again.");
  const { id_token } = (await res.json()) as { id_token?: string };
  return readIdToken(id_token, process.env.GOOGLE_CLIENT_ID!);
}

/** Checks the ID token's claims. Exported for tests. */
export function readIdToken(idToken: string | undefined, clientId: string, now = Date.now()): GoogleUser {
  const part = idToken?.split(".")[1];
  if (!part) throw new GoogleError("Google didn't send who you are. Try again.");
  let c: { iss?: string; aud?: string; exp?: number; sub?: string; email?: string; email_verified?: boolean | string; name?: string };
  try {
    c = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  } catch {
    throw new GoogleError("Google's answer couldn't be read. Try again.");
  }
  if (c.aud !== clientId) throw new GoogleError("That sign-in was meant for a different app.");
  if (c.iss !== "https://accounts.google.com" && c.iss !== "accounts.google.com") throw new GoogleError("That sign-in didn't come from Google.");
  if (typeof c.exp !== "number" || c.exp * 1000 < now) throw new GoogleError("That sign-in expired. Try again.");
  if (!c.sub || !c.email) throw new GoogleError("Google didn't share your email. Try again and allow it.");
  if (c.email_verified !== true && c.email_verified !== "true") throw new GoogleError("Verify your email with Google first, then sign in.", "unverified");
  return { sub: c.sub, email: c.email.toLowerCase(), name: c.name?.slice(0, 120) || null };
}
