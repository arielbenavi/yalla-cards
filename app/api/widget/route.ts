import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { isWidgetKey } from "@/lib/auth";
import { Rating, State } from "@/lib/fsrs";
import { againIds, widgetPool, widgetWords, type WidgetWord } from "@/lib/widget-words";

type Row = { id: string; card: Card | Card[] | null };
type Card = { hebrew_meaning: string; translit_nikud: string; arabic_script: string | null };
const COLUMNS = "id, card:cards(hebrew_meaning, translit_nikud, arabic_script)";

const wordOf = (r: Row): WidgetWord[] => {
  const c = Array.isArray(r.card) ? r.card[0] : r.card;
  return c ? [{ he: c.hebrew_meaning, nikud: c.translit_nikud, ar: c.arabic_script ?? "" }] : [];
};

/**
 * Words for the lock-screen widget: 48 hours ahead, one an hour. First the words Ariel graded "שוב"
 * in the last 30 days, then the hardest studied words (most lapses, then FSRS difficulty).
 * Read only: seeing a word is not a review.
 */
export async function GET(request: Request) {
  if (!isWidgetKey(request.headers.get("authorization"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const now = Date.now();
  const tz = Number(new URL(request.url).searchParams.get("tz") ?? 0);
  const db = supabaseAdmin();
  const [log, hardest] = await Promise.all([
    db
      .from("review_log")
      .select("card_srs_id, reviewed_at")
      .eq("rating", Rating.Again)
      .gte("reviewed_at", new Date(now - 30 * 86_400_000).toISOString())
      .order("reviewed_at", { ascending: false })
      .limit(1000),
    db
      .from("card_srs")
      .select(COLUMNS)
      .neq("state", State.New)
      .order("lapses", { ascending: false })
      .order("difficulty", { ascending: false })
      .order("id", { ascending: true })
      .limit(200),
  ]);
  if (log.error) return NextResponse.json({ error: log.error.message }, { status: 500 });
  if (hardest.error) return NextResponse.json({ error: hardest.error.message }, { status: 500 });

  const ids = againIds(log.data ?? [], now).slice(0, 120);
  const again = ids.length ? await db.from("card_srs").select(COLUMNS).in("id", ids) : { data: [], error: null };
  if (again.error) return NextResponse.json({ error: again.error.message }, { status: 500 });
  const byId = new Map(((again.data ?? []) as Row[]).map((r) => [r.id, r]));

  const againWords = ids.flatMap((id) => (byId.has(id) ? wordOf(byId.get(id)!) : []));
  const hardWords = ((hardest.data ?? []) as Row[]).flatMap(wordOf);
  // Time-of-day words come from the same hard words, so an easy word never gets in
  const words = widgetWords(widgetPool(againWords, hardWords), [...againWords, ...hardWords], now, Number.isFinite(tz) && Math.abs(tz) <= 14 * 60 ? tz : 0);
  return NextResponse.json({ words }, { headers: { "Cache-Control": "private, no-store" } });
}
