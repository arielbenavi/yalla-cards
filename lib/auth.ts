import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Two cookies, both signed with AUTH_SECRET, so a page needs no database to know who it is:
//   yalla_auth  the password login (Playwright tests and scripts)
//   yalla_user  a Google login, with the email inside (app/auth/callback)
export const AUTH_COOKIE = "yalla_auth";
export const USER_COOKIE = "yalla_user";
const MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 days

const sign = (text: string) => createHmac("sha256", process.env.AUTH_SECRET!).update(text).digest("hex");

function sameSignature(given: string, text: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(sign(text));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createAuthCookieValue(): { value: string; maxAge: number } {
  const expiry = String(Date.now() + MAX_AGE_SEC * 1000);
  return { value: `${expiry}.${sign(expiry)}`, maxAge: MAX_AGE_SEC };
}

export function isValidAuthCookie(cookieValue: string | undefined): boolean {
  if (!cookieValue) return false;
  const [expiry, signature] = cookieValue.split(".");
  if (!expiry || !signature) return false;
  if (!(Date.now() <= Number(expiry))) return false;
  return sameSignature(signature, expiry);
}

// "user" is part of the signed text, so neither cookie can pass for the other
const userText = (email64: string, expiry: string) => `user.${email64}.${expiry}`;

export function createUserCookieValue(email: string, now = Date.now()): { value: string; maxAge: number } {
  const email64 = Buffer.from(email.trim().toLowerCase()).toString("base64url");
  const expiry = String(now + MAX_AGE_SEC * 1000);
  return { value: `${email64}.${expiry}.${sign(userText(email64, expiry))}`, maxAge: MAX_AGE_SEC };
}

/** The signed-in email, or null. `renew`: past half its life, so give a new one. */
export function readUserCookie(value: string | undefined, now = Date.now()): { email: string; renew: boolean } | null {
  const [email64, expiry, signature, ...rest] = (value ?? "").split(".");
  if (!email64 || !expiry || !signature || rest.length) return null;
  if (!(now <= Number(expiry)) || !sameSignature(signature, userText(email64, expiry))) return null;
  return { email: Buffer.from(email64, "base64url").toString(), renew: Number(expiry) - now < (MAX_AGE_SEC * 1000) / 2 };
}

/** Safari drops a Secure cookie on http://localhost; production is always https. */
export const cookieOptions = (protocol: string, maxAge: number) =>
  ({ httpOnly: true, secure: protocol === "https:", sameSite: "lax", path: "/", maxAge }) as const;

const emails = (list: string | undefined) => (list ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

// The app is open to any Google account when ALLOWED_EMAILS is unset.
export function isAllowedEmail(email: string): boolean {
  const allowed = emails(process.env.ALLOWED_EMAILS);
  return !allowed.length || allowed.includes(email.toLowerCase());
}

// The admin is Ariel: his Google account, or the password cookie (kept for the
// Playwright tests and scripts, at /login?password=1). Before 2026-10-29 only the
// password counted, so on his own Google login the admin tools — and /simulate —
// were closed to him.
export async function isAdminRequest(): Promise<boolean> {
  const jar = await cookies();
  if (isValidAuthCookie(jar.get(AUTH_COOKIE)?.value)) return true;
  const user = readUserCookie(jar.get(USER_COOKIE)?.value);
  return !!user && isAdminEmail(user.email);
}

export function isAdminEmail(email: string): boolean {
  return emails(process.env.ADMIN_EMAILS ?? "ariel5rols@gmail.com").includes(email.toLowerCase());
}

// The lock-screen widget (Scriptable) has no cookies. This key opens /api/widget and nothing else:
// the signed text is fixed and is not a date or an email, so it cannot pass for a login cookie.
export const widgetKey = () => sign("lock-screen-widget");

export function isWidgetKey(header: string | null): boolean {
  return !!header?.startsWith("Bearer ") && sameSignature(header.slice(7), "lock-screen-widget");
}
