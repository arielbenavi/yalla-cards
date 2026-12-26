import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { isWidgetKey } from "@/lib/auth";
import { State } from "@/lib/fsrs";
import { widgetWords, type WidgetWord } from "@/lib/widget-words";

/**
 * Words for the lock-screen widget: 48 hours ahead, one an hour. The words Ariel already studied
 * and finds hardest (most lapses, then FSRS difficulty). Read only: seeing a word is not a review.
 */
export async function GET(request: Request) {
  if (!isWidgetKey(request.headers.get("authorization"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const tz = Number(new URL(request.url).searchParams.get("tz") ?? 0);
  const { data, error } = await supabaseAdmin()
    .from("card_srs")
    .select("id, card:cards(hebrew_meaning, translit_nikud, arabic_script)")
    .neq("state", State.New)
    .order("lapses", { ascending: false })
    .order("difficulty", { ascending: false })
    .order("id", { ascending: true })
    .limit(1000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const all = (data ?? []).flatMap((r): WidgetWord[] => {
    const c = Array.isArray(r.card) ? r.card[0] : r.card;
    return c ? [{ he: c.hebrew_meaning, nikud: c.translit_nikud, ar: c.arabic_script ?? "" }] : [];
  });
  const words = widgetWords(all.slice(0, 200), all, Date.now(), Number.isFinite(tz) && Math.abs(tz) <= 14 * 60 ? tz : 0);
  return NextResponse.json({ words }, { headers: { "Cache-Control": "private, no-store" } });
}
