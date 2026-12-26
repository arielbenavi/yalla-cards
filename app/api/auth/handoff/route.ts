import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { cookieOptions, createUserCookieValue, USER_COOKIE } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import { HANDOFF_TTL_MS, isNonce } from "@/lib/auth-handoff";
import { NONCE_COOKIE } from "@/lib/google-login";

// The iPhone app polls this while the Safari sheet is open. When the sign-in is there, the answer
// signs in the web view that started it (its cookie holds the same nonce), once.
export async function GET(request: NextRequest) {
  const nonce = request.nextUrl.searchParams.get("nonce");
  if (!isNonce(nonce)) return NextResponse.json({ error: "bad nonce" }, { status: 400 });
  const db = supabaseAdmin();
  // Old rows from abandoned sign-ins. The login page also calls this before it opens Google: with
  // the database down the sign-in cannot finish, and the page used to wait ten minutes
  const { error } = await db.from("auth_handoff").delete().lt("created_at", new Date(Date.now() - HANDOFF_TTL_MS).toISOString());
  if (error) return NextResponse.json({ error: "database unavailable" }, { status: 503 });

  const mine = request.cookies.get(NONCE_COOKIE)?.value.split("|")[0] === nonce;
  const { data } = mine ? await db.from("auth_handoff").delete().eq("nonce", nonce).select("code").maybeSingle() : { data: null };
  const response = NextResponse.json({ ok: !!data }, { headers: { "Cache-Control": "no-store" } });
  if (data) {
    const { value, maxAge } = createUserCookieValue(data.code);
    response.cookies.set(USER_COOKIE, value, cookieOptions(request.nextUrl.protocol, maxAge));
    response.cookies.delete(NONCE_COOKIE);
  }
  return response;
}
