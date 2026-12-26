import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE, cookieOptions, createUserCookieValue, isAdminEmail, isAllowedEmail, isValidAuthCookie, readUserCookie, USER_COOKIE } from "@/lib/auth";

// The manifest and icons are fetched by the phone when adding to the home
// screen, without the session — behind the login they would come back as a
// redirect and the icon would be a blank tile.
const PUBLIC = [
  "/login",
  "/auth/", // the Google sign-in itself
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
  "/apple-icon",
  // A service worker script that redirects to /login is refused by the browser
  // outright, and with it the whole offline copy. It holds no data.
  "/sw.js",
];
const ADMIN_ONLY = ["/inbox", "/recordings", "/notes", "/admin"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC.some((p) => pathname.startsWith(p))) return NextResponse.next();

  // Admin: valid HMAC cookie — fast path, no DB call
  const isAdmin = isValidAuthCookie(request.cookies.get(AUTH_COOKIE)?.value);
  if (isAdmin) return NextResponse.next();

  // Regular user: the signed cookie of a Google login
  const user = readUserCookie(request.cookies.get(USER_COOKIE)?.value);
  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("from", pathname);
    return NextResponse.redirect(url);
  }

  // Checked on every page, so an address taken off ALLOWED_EMAILS is out at once
  if (!isAllowedEmail(user.email)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("error", "unauthorized");
    return NextResponse.redirect(url);
  }

  // Regular user: block admin-only pages. Ariel's own Google login is not one: until
  // 26.12 the menu showed him the admin pages and they sent him back to the review.
  if (!isAdminEmail(user.email) && ADMIN_ONLY.some((p) => pathname.startsWith(p))) {
    return NextResponse.redirect(new URL("/review", request.url));
  }

  const response = NextResponse.next();
  // Someone who keeps using the app is never signed out
  if (user.renew) {
    const { value, maxAge } = createUserCookieValue(user.email);
    response.cookies.set(USER_COOKIE, value, cookieOptions(request.nextUrl.protocol, maxAge));
  }
  return response;
}

export const config = {
  // Skip static assets and all API routes (API routes use supabaseAdmin which is service-role)
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|api/).*)"],
};
