import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { HANDOFF_TTL_MS, isNonce } from "@/lib/auth-handoff";

// The app polls this while the Safari sheet is open. Returns the code once.
export async function GET(request: NextRequest) {
  const nonce = request.nextUrl.searchParams.get("nonce");
  if (!isNonce(nonce)) return NextResponse.json({ error: "bad nonce" }, { status: 400 });
  const db = supabaseAdmin();
  const { data, error } = await db.from("auth_handoff").delete().eq("nonce", nonce).select("code, created_at").maybeSingle();
  // The login page checks this before it opens Google: with the database down the
  // sign-in cannot finish, and the page used to wait on "מתחבר..." for ten minutes
  if (error) return NextResponse.json({ error: "database unavailable" }, { status: 503 });
  // Old rows from abandoned sign-ins
  await db.from("auth_handoff").delete().lt("created_at", new Date(Date.now() - HANDOFF_TTL_MS).toISOString());
  const fresh = data && Date.now() - new Date(data.created_at).getTime() < HANDOFF_TTL_MS;
  return NextResponse.json({ code: fresh ? data.code : null }, { headers: { "Cache-Control": "no-store" } });
}
