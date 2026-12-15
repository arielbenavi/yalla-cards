import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { isNonce } from "@/lib/auth-handoff";

// Google sends the Safari sheet here (app/login/page.tsx, googleInApp). The
// code is stored for the app to collect; Safari keeps no session.
export async function GET(request: NextRequest) {
  const nonce = request.nextUrl.searchParams.get("nonce");
  const code = request.nextUrl.searchParams.get("code");
  const ok = isNonce(nonce) && !!code;
  if (ok) {
    const { error } = await supabaseAdmin().from("auth_handoff").upsert({ nonce, code });
    if (error) return page("משהו נכשל בשמירת הכניסה. סגור ונסה שוב.");
  }
  return page(ok ? "נכנסת ✓ אפשר לסגור את החלון ולחזור לאפליקציה." : "הכניסה לא הושלמה. סגור ונסה שוב.");
}

function page(msg: string) {
  return new NextResponse(
    `<!doctype html><html dir="rtl" lang="he"><meta name="viewport" content="width=device-width,initial-scale=1"><title>יאללה כרטיסים</title><body style="font-family:-apple-system,sans-serif;text-align:center;padding:4rem 1rem;font-size:1.2rem"><p id="msg">${msg}</p></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}
