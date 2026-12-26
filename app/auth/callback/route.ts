import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { cookieOptions, createUserCookieValue, isAllowedEmail, USER_COOKIE } from "@/lib/auth";
import { isNonce, safeNext } from "@/lib/auth-handoff";
import { NONCE_COOKIE, readGoogleToken } from "@/lib/google-login";
import { supabaseAdmin } from "@/lib/supabase";

// Google posts the result of a sign-in here (lib/google-login.ts).
export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const phone = form?.get("state") === "phone";
  const token = form?.get("id_token");
  const user = typeof token === "string" ? await readGoogleToken(token).catch((e) => void console.error("google login:", e.message)) : null;

  if (phone) {
    // The Safari sheet. The email waits for the app; Safari itself stays signed out
    if (!user || !isNonce(user.nonce)) return page("הכניסה לא הושלמה. סגור ונסה שוב.");
    if (!isAllowedEmail(user.email)) return page("החשבון הזה לא מאושר לגישה לאפליקציה.");
    const { error } = await supabaseAdmin().from("auth_handoff").insert({ nonce: user.nonce, code: user.email });
    return page(error ? "משהו נכשל בשמירת הכניסה. סגור ונסה שוב." : "נכנסת ✓ אפשר לסגור את החלון ולחזור לאפליקציה.");
  }

  // 303: the browser goes on with a GET
  const go = (path: string) => {
    const response = NextResponse.redirect(new URL(path, request.nextUrl.origin), 303);
    response.cookies.delete(NONCE_COOKIE);
    return response;
  };
  const [nonce, next] = (request.cookies.get(NONCE_COOKIE)?.value ?? "").split("|");
  if (!user || !nonce || user.nonce !== nonce) return go("/login?error=oauth_failed");
  if (!isAllowedEmail(user.email)) return go("/login?error=unauthorized");
  const response = go(safeNext(next));
  const { value, maxAge } = createUserCookieValue(user.email);
  response.cookies.set(USER_COOKIE, value, cookieOptions(request.nextUrl.protocol, maxAge));
  return response;
}

export function GET(request: NextRequest) {
  return NextResponse.redirect(new URL("/login?error=oauth_failed", request.nextUrl.origin));
}

function page(msg: string) {
  return new NextResponse(
    `<!doctype html><html dir="rtl" lang="he"><meta name="viewport" content="width=device-width,initial-scale=1"><title>יאללה כרטיסים</title><body style="font-family:-apple-system,sans-serif;text-align:center;padding:4rem 1rem;font-size:1.2rem"><p id="msg">${msg}</p></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}
