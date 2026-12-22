import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { scheduleReview, type CardSrsRow } from "@/lib/fsrs";
import type { Grade } from "ts-fsrs";

// Grades made on the iPhone, possibly offline, sent up when it is back online.
//
// Each one goes through the same scheduleReview as /api/review/grade, with the
// time it was actually made on the phone, so a card graded on the train in the
// morning is scheduled from the morning, not from when the phone found signal.
//
// - Sent twice (a retry after a lost response): the review_log row with that
//   card and that exact time already exists, so it is skipped.
// - Older than the card's last review (it was reviewed on the web meanwhile):
//   skipped — replaying it would rewind the schedule.
//
// - `replace` (a corrected grade, sent with `before`, the card's state just before the original):
//   if the original is the card's latest review, the card goes back to `before`, the old log row
//   is deleted and the new rating is applied at the original time. A correction whose log row
//   already has the new rating is a re-send ("duplicate"); one for a card reviewed again since is
//   "stale". With no original on the server yet, it is applied like any grade.
//
// A read that fails (database down) ends the request with 500, never with "not_found": the phone
// drops a grade once a sync and the deck after it succeed, so a swallowed error could lose it.
//
// `dry_run` computes everything and writes nothing; the app's test build uses it.
export const maxDuration = 60;

type Incoming = { card_srs_id: string; rating: Grade; reviewed_at: string; replace?: boolean; before?: Partial<CardSrsRow> };
type Outcome = "applied" | "replaced" | "duplicate" | "stale" | "not_found" | "invalid";

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { reviews?: Incoming[]; dry_run?: boolean };
  const reviews = (body.reviews ?? [])
    .slice()
    .sort((a, b) => new Date(a.reviewed_at).getTime() - new Date(b.reviewed_at).getTime());
  const dryRun = body.dry_run === true;
  const supabase = supabaseAdmin();

  const results: { card_srs_id: string; reviewed_at: string; outcome: Outcome; next_due?: string }[] = [];

  for (const r of reviews) {
    const at = new Date(r.reviewed_at);
    const result = (outcome: Outcome, next_due?: string) =>
      results.push({ card_srs_id: r.card_srs_id, reviewed_at: r.reviewed_at, outcome, next_due });

    if (![1, 2, 3, 4].includes(r.rating) || isNaN(at.getTime()) || at.getTime() > Date.now() + 5 * 60 * 1000) {
      result("invalid");
      continue;
    }

    const { data: seen, error: seenError } = await supabase
      .from("review_log")
      .select("id, rating")
      .eq("card_srs_id", r.card_srs_id)
      .eq("reviewed_at", at.toISOString())
      .limit(1);
    if (seenError) return NextResponse.json({ error: seenError.message, results }, { status: 500 });
    if (seen?.length && r.replace && r.before && seen[0].rating !== r.rating) {
      const { data: row, error: rowError } = await supabase.from("card_srs").select("*").eq("id", r.card_srs_id).maybeSingle<CardSrsRow>();
      if (rowError) return NextResponse.json({ error: rowError.message, results }, { status: 500 });
      if (!row) {
        result("not_found");
        continue;
      }
      if (!row.last_review || new Date(row.last_review).getTime() !== at.getTime()) {
        result("stale");
        continue;
      }
      const b = r.before;
      const restored: CardSrsRow = {
        ...row,
        due: String(b.due ?? row.due),
        stability: Number(b.stability ?? 0),
        difficulty: Number(b.difficulty ?? 0),
        elapsed_days: Number(b.elapsed_days ?? 0),
        scheduled_days: Number(b.scheduled_days ?? 0),
        learning_steps: Number(b.learning_steps ?? 0),
        reps: Number(b.reps ?? 0),
        lapses: Number(b.lapses ?? 0),
        state: Number(b.state ?? 0),
        last_review: b.last_review ?? null,
      };
      const { cardUpdate, logInsert } = scheduleReview(restored, r.rating, at);
      if (!dryRun) {
        const { error: updateError } = await supabase.from("card_srs").update(cardUpdate).eq("id", r.card_srs_id);
        if (updateError) return NextResponse.json({ error: updateError.message, results }, { status: 500 });
        const { error: delError } = await supabase.from("review_log").delete().eq("id", seen[0].id);
        if (delError) return NextResponse.json({ error: delError.message, results }, { status: 500 });
        const { error: logError } = await supabase
          .from("review_log")
          .insert({ card_srs_id: r.card_srs_id, ...logInsert, reviewed_at: at.toISOString() });
        if (logError) return NextResponse.json({ error: logError.message, results }, { status: 500 });
      }
      result("replaced", cardUpdate.due);
      continue;
    }
    if (seen?.length) {
      result("duplicate");
      continue;
    }

    const { data: row, error: rowError } = await supabase.from("card_srs").select("*").eq("id", r.card_srs_id).maybeSingle<CardSrsRow>();
    if (rowError) return NextResponse.json({ error: rowError.message, results }, { status: 500 });
    if (!row) {
      result("not_found");
      continue;
    }
    // ≥, not >: equal means this very review was applied and its log insert failed
    if (row.last_review && new Date(row.last_review).getTime() >= at.getTime()) {
      result("stale");
      continue;
    }

    const { cardUpdate, logInsert } = scheduleReview(row, r.rating, at);
    if (!dryRun) {
      const { error: updateError } = await supabase.from("card_srs").update(cardUpdate).eq("id", r.card_srs_id);
      if (updateError) return NextResponse.json({ error: updateError.message, results }, { status: 500 });
      const { error: logError } = await supabase
        .from("review_log")
        .insert({ card_srs_id: r.card_srs_id, ...logInsert, reviewed_at: at.toISOString() });
      if (logError) return NextResponse.json({ error: logError.message, results }, { status: 500 });
    }
    result("applied", cardUpdate.due);
  }

  return NextResponse.json({ results, dry_run: dryRun });
}
