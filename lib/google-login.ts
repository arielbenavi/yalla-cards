import { createPublicKey, verify, type JsonWebKey } from "node:crypto";

// Sign-in with Google, without a service in between (until 26.12.2026 Supabase Auth did it, and
// with Supabase blocked nobody could sign in). Google posts a signed id_token to /auth/callback;
// we check its signature against Google's public keys, so no client secret exists anywhere.
//
// web:   /auth/google → Google → POST /auth/callback, in one browser. The nonce waits in a cookie.
// phone: Google refuses the app's web view, so the sign-in runs in a Safari sheet. The app takes the
//        nonce (cookie in the web view), Safari posts to /auth/callback, which leaves the email under
//        the nonce in auth_handoff, and the app collects it at /api/auth/handoff.
export const GOOGLE_CLIENT_ID =
  process.env.GOOGLE_CLIENT_ID ?? "590757060078-9apu1etjivo0rk4vlupuegoh458vs8sc.apps.googleusercontent.com";
export const NONCE_COOKIE = "yalla_google";

export function googleUrl(origin: string, nonce: string, state: "web" | "phone"): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: `${origin}/auth/callback`,
    response_type: "id_token",
    response_mode: "form_post",
    scope: "openid email",
    nonce,
    state,
    prompt: "select_account",
  }).toString();
  return url.toString();
}

type Key = JsonWebKey & { kid?: string };
let cached: { keys: Key[]; at: number } | null = null;

async function googleKeys(kid: string): Promise<Key[]> {
  // Google changes its keys every few days: an unknown one means read again
  if (cached && Date.now() - cached.at < 3600_000 && cached.keys.some((k) => k.kid === kid)) return cached.keys;
  const res = await fetch("https://www.googleapis.com/oauth2/v3/certs", { cache: "no-store" });
  if (!res.ok) throw new Error(`google keys ${res.status}`);
  cached = { keys: (await res.json()).keys, at: Date.now() };
  return cached.keys;
}

/** The verified email and nonce of a Google id_token. Throws on anything that is not in order. */
export async function readGoogleToken(token: string, getKeys = googleKeys, now = Date.now()): Promise<{ email: string; nonce: string }> {
  const [head, body, signature, ...rest] = token.split(".");
  if (!head || !body || !signature || rest.length) throw new Error("not a token");
  const parse = (s: string) => JSON.parse(Buffer.from(s, "base64url").toString());
  const { alg, kid } = parse(head);
  if (alg !== "RS256") throw new Error("wrong algorithm");
  const jwk = (await getKeys(kid)).find((k) => k.kid === kid);
  if (!jwk) throw new Error("unknown key");
  const ok = verify("sha256", Buffer.from(`${head}.${body}`), createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(signature, "base64url"));
  if (!ok) throw new Error("wrong signature");
  const c = parse(body);
  if (c.iss !== "https://accounts.google.com" && c.iss !== "accounts.google.com") throw new Error("wrong issuer");
  if (c.aud !== GOOGLE_CLIENT_ID) throw new Error("not for this app");
  if (!(c.exp * 1000 > now - 60_000)) throw new Error("expired");
  if (c.email_verified !== true || !c.email) throw new Error("no verified email");
  if (!c.nonce) throw new Error("no nonce");
  return { email: String(c.email).toLowerCase(), nonce: String(c.nonce) };
}
