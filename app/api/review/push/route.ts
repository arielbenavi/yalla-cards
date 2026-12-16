import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { pendingPushes } from "@/lib/daily-push";

// "Push to today" from the general review. Only daily_push changes here;
// FSRS state (card_srs) is read, never written.

/** The card_srs ids pushed today and not yet reviewed since. */
export async function GET() {
  const { ids, error } = await pendingPushes(supabaseAdmin());
  if (error) return NextResponse.json({ error }, { status: 500 });
  return NextResponse.json({ ids });
}

function readIds(body: unknown): string[] | null {
  const ids = (body as { card_srs_ids?: unknown })?.card_srs_ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 2000) return null;
  return ids.every((x) => typeof x === "string" && /^[0-9a-f-]{36}$/.test(x)) ? (ids as string[]) : null;
}

export async function POST(request: Request) {
  const ids = readIds(await request.json().catch(() => null));
  if (!ids) return NextResponse.json({ error: "card_srs_ids required" }, { status: 400 });
  const pushed_at = new Date().toISOString();
  const { error } = await supabaseAdmin()
    .from("daily_push")
    .upsert(ids.map((card_srs_id) => ({ card_srs_id, pushed_at })));
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ pushed: ids.length });
}

export async function DELETE(request: Request) {
  const ids = readIds(await request.json().catch(() => null));
  if (!ids) return NextResponse.json({ error: "card_srs_ids required" }, { status: 400 });
  const { error } = await supabaseAdmin().from("daily_push").delete().in("card_srs_id", ids);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ removed: ids.length });
}
