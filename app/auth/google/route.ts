import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { googleUrl, NONCE_COOKIE } from "@/lib/google-login";
import { HANDOFF_TTL_MS, newNonce, safeNext } from "@/lib/auth-handoff";

// Starts a Google sign-in (lib/google-login.ts). ?next= where to go after it.
// ?phone=1: the iPhone app; answers with the address for its Safari sheet.
export async function GET(request: NextRequest) {
  const { origin, protocol, searchParams } = request.nextUrl;
  const phone = searchParams.get("phone") === "1";
  const nonce = newNonce();
  const url = googleUrl(origin, nonce, phone ? "phone" : "web");
  const response = phone ? NextResponse.json({ url, nonce }) : NextResponse.redirect(url);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(NONCE_COOKIE, `${nonce}|${safeNext(searchParams.get("next"))}`, {
    httpOnly: true,
    // Google's answer is a POST from its own site, and a "lax" cookie does not come with that.
    // "none" must be Secure, which Chrome also accepts on http://localhost.
    secure: !phone || protocol === "https:",
    sameSite: phone ? "lax" : "none",
    path: "/",
    maxAge: HANDOFF_TTL_MS / 1000,
  });
  return response;
}
