// The most frequent spoken words the deck lacked (28.11.26). Frequency = how often a MuFeed dictionary
// entry is tagged in MuFeed's video subtitles (segment_words, 21k rows; scripts/mufeed/freq.json).
// Data: scripts/data/top-words-2026-11-28.json (made from dict.json + freq.json, story-only nouns left out).
// Pointing is MuFeed's (ّ → dagesh, ׳ → '), pronouns as the course book writes them. Lesson "מילים נפוצות".
// Each new card's own card_srs row gets due = 1.1.26 + rank seconds, so the daily queue serves them first,
// most frequent first. No existing FSRS row is touched.
//   npx tsx scripts/insert-top-words.ts [--apply]
import { config } from "dotenv"; import { readFileSync } from "fs"; import { createClient } from "@supabase/supabase-js";
import { fixBet } from "../lib/word-lookup";
config({ path: ".env.local" });
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
const APPLY = process.argv.includes("--apply");
const LESSON = "מילים נפוצות";
type W = { rank: number; freq: number; ar: string; ar_pres: string | null; tr: string; tr_pres: string | null; pl: string | null; phrase: boolean; wt: string; he: string };
const words: W[] = JSON.parse(readFileSync("scripts/data/top-words-2026-11-28.json", "utf8"));
// The course book's spelling wins over MuFeed's for these.
const BOOK: Record<string, string> = { "أِنْتَ": "אִנְתֵ", "هُوّ": "הֻוֵּ", "هِيّ": "הִיֵּ", "مَاشَاللَّه / مَا شَاءَ اللَّه": "מַאשַאללַּה", "اللَّه": "אַללַּה", "يَلَّا": "יַאללַּה", "اللَّه يَعْفِيك": "אַללַּה יַעְפִיכּ" };
const he = (s: string | null) => s && fixBet(s.replace(/ّ/g, "ּ").replace(/׳/g, "'").replace(/\s*\/\s*/g, " / ").trim())
  .replace(/(^|\s)אֵלְ/g, "$1(א)לְ").replace(/(^|\s)אֵ([זסשצתדנר])/g, "$1(אל)$2").replace(/^את(?=ְ)/, "אִת").replace(/^אש/, "אִש").replace(/^אס/, "אִס").replace(/\u05BC(?=[\u0591-\u05C7]*\u05BC)/g, "").normalize("NFC");
(async () => {
  let { data: l } = await sb.from("lessons").select("id").eq("title", LESSON).maybeSingle();
  if (APPLY && !l) { const r = await sb.from("lessons").insert({ title: LESSON, date: "2026-11-28", source: "other", notes: "המילים הנפוצות ביותר בסרטונים של מופיד שלא היו בחפיסה" }).select("id").single(); if (r.error) throw r.error; l = r.data; }
  for (const w of words) {
    const verb = w.wt.startsWith("verb") && w.tr_pres;
    const tr = BOOK[w.ar] ?? (verb ? `${he(w.tr)} / ${he(w.tr_pres)}` : he(w.tr)!);
    const ar = verb && w.ar_pres ? `${w.ar} / ${w.ar_pres}` : w.ar;
    const meaning = verb ? `${w.he} (עבר / הווה)` : w.he;
    console.log(w.rank, tr, "=", meaning);
    if (!APPLY) continue;
    const { data, error } = await sb.from("cards").insert({ translit_nikud: tr, arabic_script: ar, hebrew_meaning: meaning, item_type: w.phrase || tr.includes(" ") && !verb ? "phrase" : "word", notes: `מופיד. מקום ${w.rank} בשכיחות בסרטונים של מופיד`, plural_form: he(w.pl), lesson_id: l!.id, chatifai_verified: false, mufeed_verified: !BOOK[w.ar] }).select("id").single();
    if (error) throw error;
    const due = new Date(Date.UTC(2026, 0, 1) + w.rank * 1000).toISOString();
    const { error: e2 } = await sb.from("card_srs").insert({ card_id: data.id, direction: "he_to_ar", due }); if (e2) throw e2;
  }
  if (APPLY) console.log("✅ done");
})();
