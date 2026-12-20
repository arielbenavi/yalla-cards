import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { signRecordings } from "@/lib/signed-urls";
import { Rating, State } from "@/lib/fsrs";
import { config } from "@/lib/config";
import { pickNew, spreadLong, isLong } from "@/lib/daily-queue";
import { pendingPushes } from "@/lib/daily-push";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const modeAll = searchParams.get("mode") === "all";
  const modeSelected = searchParams.get("mode") === "selected";
  const idsParam = searchParams.get("ids") ?? "";

  const supabase = supabaseAdmin();
  const now = new Date().toISOString();

  const cardSelect =
    "id, direction, due, stability, difficulty, elapsed_days, scheduled_days, learning_steps, reps, lapses, state, last_review, card:cards(id, hebrew_meaning, translit_nikud, arabic_script, item_type, notes, plural_form, course_verified, clip_path, lesson_id, audio_start_sec, audio_end_sec, self_score)";

  // PostgREST returns at most 1000 rows per request. card_srs is at ~974 and
  // growing, so these reads are about to start truncating silently. Paging
  // changes no behaviour today — it keeps each query returning everything it
  // already intends to return.
  //
  // The new-card query is the one that would break worst: it fetches `due ASC`
  // and then re-ranks newest-lesson-first in memory, so a cap would drop the
  // newest lessons — precisely the cards that ranking exists to surface —
  // before the ranking ever ran.
  type Paged<T> = { data: T[] | null; error: { message: string } | null };
  async function fetchAll<T>(
    build: () => { range: (a: number, b: number) => PromiseLike<Paged<T>> }
  ): Promise<Paged<T>> {
    const out: T[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await build().range(from, from + 999);
      if (error) return { data: null, error };
      if (!data?.length) break;
      out.push(...data);
      if (data.length < 1000) break;
    }
    return { data: out, error: null };
  }

  let rows;

  if (modeSelected && idsParam) {
    const ids = idsParam.split(",").filter(Boolean);
    const { data, error } = await supabase
      .from("card_srs")
      .select(cardSelect)
      .in("id", ids);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    // Shuffle so the user doesn't study in browse-list order
    const shuffled = (data ?? []).slice().sort(() => Math.random() - 0.5);
    rows = shuffled;
  } else if (modeAll) {
    const { data, error } = await fetchAll(() =>
      supabase.from("card_srs").select(cardSelect).order("due", { ascending: true })
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Untagged first, then hardest-self-rated to easiest (note db2eb95b).
    //
    // This used to shuffle, which buried the 870 cards he has never rated behind
    // the 198 he has — exactly backwards, since an unrated card is the one he has
    // no information about. Within the rated ones, שוב comes before קשה before
    // טוב before קל so the weakest material is met while attention is freshest.
    //
    // Ordering only. Nothing here writes self_score or any FSRS field.
    const SELF_SCORE_ORDER = (s: number | null | undefined) => (s == null ? -1 : s);
    rows = (data ?? [])
      .slice()
      .sort(() => Math.random() - 0.5)
      .sort(
        (a, b) =>
          SELF_SCORE_ORDER((a.card as { self_score?: number | null })?.self_score) -
          SELF_SCORE_ORDER((b.card as { self_score?: number | null })?.self_score)
      );
  } else {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [{ data: newTodayRows }, { data: easyTodayRows }] = await Promise.all([
      supabase
        .from("review_log")
        .select("card_srs:card_srs(card:cards(translit_nikud))")
        .eq("state", State.New)
        .gte("reviewed_at", startOfDay.toISOString()),
      // Cards rated Easy today (in any review mode) are skipped to avoid same-day double-review
      supabase
        .from("review_log")
        .select("card_srs_id")
        .eq("rating", Rating.Easy)
        .gte("reviewed_at", startOfDay.toISOString()),
    ]);
    const newDoneToday = newTodayRows?.length ?? 0;
    // Long (sentence) cards already introduced today count against the day's long share
    const longNewToday = (newTodayRows ?? []).filter((r) => {
      const srs = Array.isArray(r.card_srs) ? r.card_srs[0] : r.card_srs;
      const card = Array.isArray(srs?.card) ? srs?.card[0] : srs?.card;
      return isLong(card?.translit_nikud);
    }).length;

    const remainingNewAllowance = Math.max(0, config.newCardsPerDay - newDoneToday);

    const easyTodayIds = (easyTodayRows ?? []).map((r) => r.card_srs_id);

    const textOf = (row: { card: unknown }) => {
      const card = (Array.isArray(row.card) ? row.card[0] : row.card) as { translit_nikud?: string } | null;
      return card?.translit_nikud;
    };

    const buildDue = () => {
      let q = supabase
        .from("card_srs")
        .select(cardSelect)
        .neq("state", State.New)
        .lte("due", now)
        .order("due", { ascending: true })
        .order("id", { ascending: true }); // ties (one insert batch) break as on the phone
      if (easyTodayIds.length > 0) q = q.not("id", "in", `(${easyTodayIds.join(",")})`);
      return q;
    };
    const { data: dueRows, error: dueError } = await fetchAll(buildDue);

    if (dueError) return NextResponse.json({ error: dueError.message }, { status: 500 });

    let newRows: typeof dueRows = [];
    if (remainingNewAllowance > 0) {
      // New cards are introduced newest-lesson-first. Ordering by `due` alone means
      // insertion order, which drip-feeds the earliest lessons for months while the
      // current lesson's words never surface. Within a lesson `due ASC` still holds,
      // so lesson progression is preserved — that part is intentional.
      const buildNew = () => {
        let q = supabase
          .from("card_srs")
          .select(cardSelect)
          .eq("state", State.New)
          .lte("due", now)
          .order("due", { ascending: true })
          .order("id", { ascending: true });
        if (easyTodayIds.length > 0) q = q.not("id", "in", `(${easyTodayIds.join(",")})`);
        return q;
      };
      const { data: newCandidates, error: newError } = await fetchAll(buildNew);
      if (newError) return NextResponse.json({ error: newError.message }, { status: 500 });

      const { data: lessonRows } = await supabase.from("lessons").select("id, date");
      // Lessonless cards sort last, never ahead of a real lesson
      const lessonDate = new Map((lessonRows ?? []).map((l) => [l.id, l.date ?? ""]));
      const rank = (row: NonNullable<typeof newCandidates>[number]) => {
        const card = Array.isArray(row.card) ? row.card[0] : row.card;
        return lessonDate.get(card?.lesson_id ?? "") ?? "";
      };

      newRows = pickNew(
        (newCandidates ?? []).slice().sort((a, b) => rank(b).localeCompare(rank(a))),
        remainingNewAllowance,
        longNewToday,
        textOf
      );
    }

    // Sentences spread among the words, due and new each in their own run (lib/daily-queue.ts)
    rows = [...spreadLong(dueRows ?? [], textOf), ...spreadLong(newRows ?? [], textOf)];

    // Cards pushed to today from the general review come first, until reviewed
    // after the push (lib/daily-push.ts). They are extra: the new-card allowance
    // and the due list stay as they are. Easy-today still wins.
    const { ids: pushedIds, error: pushError } = await pendingPushes(supabase);
    if (pushError) return NextResponse.json({ error: pushError }, { status: 500 });
    const pushed = pushedIds.filter((id) => !easyTodayIds.includes(id));
    if (pushed.length) {
      const { data: pushedRows, error: pErr } = await supabase.from("card_srs").select(cardSelect).in("id", pushed);
      if (pErr) return NextResponse.json({ error: pErr.message }, { status: 500 });
      const byId = new Map((pushedRows ?? []).map((r) => [r.id, r]));
      const first = pushed.map((id) => byId.get(id)).filter((r): r is NonNullable<typeof r> => !!r);
      const pushedSet = new Set(pushed);
      rows = [...first, ...rows.filter((r) => !pushedSet.has(r.id))];
    }
  }

  const cardOf = (row: (typeof rows)[number]) => (Array.isArray(row.card) ? row.card[0] : row.card);
  const audio = await signRecordings(supabase, rows.map((r) => cardOf(r)?.clip_path), 60 * 10);
  const withAudioUrl = rows.map((row) => {
      const card = cardOf(row);
      const audioUrl = (card?.clip_path && audio.get(card.clip_path)) || null;

      return {
        card_srs_id: row.id,
        direction: row.direction,
        card_id: card?.id,
        hebrew_meaning: card?.hebrew_meaning,
        translit_nikud: card?.translit_nikud,
        arabic_script: card?.arabic_script,
        item_type: card?.item_type,
        notes: card?.notes,
        plural_form: card?.plural_form,
        course_verified: card?.course_verified,
        audio_url: audioUrl,
        audio_start_sec: card?.audio_start_sec ?? null,
        audio_end_sec: card?.audio_end_sec ?? null,
        // Exposed so the ordering in mode=all is checkable from outside — an
        // ordering that only exists inside the handler cannot be tested.
        self_score: (card as { self_score?: number | null })?.self_score ?? null,
      };
  });

  return NextResponse.json({
    cards: withAudioUrl,
    remaining_due: modeAll ? withAudioUrl.length : 0,
    remaining_new: 0,
  });
}
