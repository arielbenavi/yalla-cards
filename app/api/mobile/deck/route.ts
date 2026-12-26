import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { readDeck, SIGN_SECONDS, signSlot, type DeckPart, type Keep } from "@/lib/deck-cache";
import { supabaseAdmin } from "@/lib/supabase";
import type { DeckCard, ReviewEvent } from "@/lib/daily-queue";

// The whole deck with its FSRS state, for the iPhone app to keep on the phone
// and review from with no network. The app builds the daily queue itself
// (lib/daily-queue.ts) from this and the last two days of review_log.
//
// Read only.
export const maxDuration = 60;

type Row = {
  id: string;
  direction: "he_to_ar" | "ar_to_he";
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review: string | null;
  card: {
    id: string;
    hebrew_meaning: string;
    translit_nikud: string;
    arabic_script: string | null;
    item_type: string;
    notes: string | null;
    plural_form: string | null;
    course_verified: boolean | null;
    clip_path: string | null;
    lesson_id: string | null;
    audio_start_sec: number | null;
    audio_end_sec: number | null;
  } | null;
};

// Next's data cache: shared by all server instances and kept across deploys
const keep: Keep = (key, read) => unstable_cache(read, key, { revalidate: false })();

export async function GET() {
  const supabase = supabaseAdmin();

  let rows: Row[];
  try {
    rows = await readDeck<Row>(
      {
        hashes: async () => {
          const { data, error } = await supabase.rpc("deck_hashes");
          if (error) throw new Error(error.message);
          return data as Record<string, string>;
        },
        part: async (bucket) => {
          const { data, error } = await supabase.rpc("deck_bucket", { b: Number(bucket) });
          if (error) throw new Error(error.message);
          return data as DeckPart<Row>;
        },
      },
      keep
    );
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }

  const { data: lessons } = await supabase.from("lessons").select("id, date");
  const lessonDate = new Map((lessons ?? []).map((l) => [l.id as string, (l.date as string | null) ?? ""]));

  // Two days back covers "today" in any time zone the phone is in
  const since = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
  const { data: logs, error: logError } = await supabase
    .from("review_log")
    .select("card_srs_id, rating, state, reviewed_at")
    .gte("reviewed_at", since)
    .returns<ReviewEvent[]>();
  if (logError) return NextResponse.json({ error: logError.message }, { status: 500 });

  const cards: DeckCard[] = rows
    .filter((r) => r.card)
    .map((r) => ({
      card_srs_id: r.id,
      card_id: r.card!.id,
      direction: r.direction,
      hebrew_meaning: r.card!.hebrew_meaning,
      translit_nikud: r.card!.translit_nikud,
      arabic_script: r.card!.arabic_script,
      item_type: r.card!.item_type,
      notes: r.card!.notes,
      plural_form: r.card!.plural_form,
      course_verified: r.card!.course_verified,
      clip_path: r.card!.clip_path,
      audio_start_sec: r.card!.audio_start_sec,
      audio_end_sec: r.card!.audio_end_sec,
      lesson_date: lessonDate.get(r.card!.lesson_id ?? "") ?? "",
      srs: {
        due: r.due,
        stability: r.stability,
        difficulty: r.difficulty,
        elapsed_days: r.elapsed_days,
        scheduled_days: r.scheduled_days,
        learning_steps: r.learning_steps,
        reps: r.reps,
        lapses: r.lapses,
        state: r.state,
        last_review: r.last_review,
      },
    }));

  // One signed link per clip, for the phone to download and keep. The list of links is
  // itself 130KB, so it is made once per slot and not on every read.
  const paths = [...new Set(cards.map((c) => c.clip_path).filter((p): p is string => !!p))].sort();
  let audio: Record<string, string> = {};
  if (paths.length) {
    const list = createHash("md5").update(paths.join("\n")).digest("hex");
    audio = await keep(["deck-audio-neon", signSlot(), list], async () => {
      const { data: signed, error } = await supabase.storage.from("recordings").createSignedUrls(paths, SIGN_SECONDS);
      if (error) throw error;
      const links: Record<string, string> = {};
      for (const s of signed ?? []) if (s.path && s.signedUrl) links[s.path] = s.signedUrl;
      return links;
    }).catch(() => ({}));
  }

  return NextResponse.json({
    generated_at: new Date().toISOString(),
    cards,
    reviews: logs ?? [],
    audio,
  });
}
