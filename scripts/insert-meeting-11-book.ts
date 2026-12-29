// Book vocabulary of meeting 11 (pp. 182–184), into the existing lesson "מפגש 11".
// Skips words the deck already has (by Arabic). FSRS untouched apart from each new card's own card_srs row.
//   npx tsx scripts/insert-meeting-11-book.ts [--apply]
import { config } from "dotenv"; import { createClient } from "@supabase/supabase-js";
import { ROWS } from "./data/meeting-11-book";
config({ path: ".env.local" });
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
const APPLY = process.argv.includes("--apply");
const na = (s: string) => (s ?? "").replace(/[ً-ْـ؟?!،,.\s–()-]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
/** Same Arabic letters, different word: insert anyway (once: a rerun finds its own card by the pointing). */
const FORCE = new Set<string>(["מְפַרַּק"]);
(async () => {
  const all: { arabic_script: string | null; translit_nikud: string; hebrew_meaning: string }[] = [];
  for (let f = 0; ; f += 1000) {
    const { data, error } = await sb.from("cards").select("id,arabic_script,translit_nikud,hebrew_meaning").order("id").range(f, f + 999);
    if (error) throw error; all.push(...data!); if (data!.length < 1000) break;
  }
  const have = new Map<string, string>();
  const add = (ar: string | null, d: string) => { for (const p of [ar ?? "", ...(ar ?? "").split("/")]) if (na(p) && !have.has(na(p))) have.set(na(p), d); };
  for (const c of all) add(c.arabic_script, `${c.translit_nikud} = ${c.hebrew_meaning}`);
  const fresh = ROWS.filter(([tr, ar, he]) => {
    const k = FORCE.has(tr) && !all.some((c) => c.translit_nikud === tr && c.arabic_script === ar) ? undefined : [ar, ...ar.split("/")].map(na).find((x) => x && have.has(x));
    if (k) console.log("skip", tr, "=", he, "←", have.get(k)); else add(ar, `${tr} = ${he}`);
    return !k;
  });
  console.log(`new ${fresh.length} of ${ROWS.length}`);
  if (!APPLY) return console.log("dry run");
  const title = "מפגש 11";
  const { data: l, error: e0 } = await sb.from("lessons").select("id").eq("title", title).single(); if (e0) throw e0;
  for (const [tr, ar, he, type, n, pl, cv] of fresh) {
    const { data, error } = await sb.from("cards").insert({ translit_nikud: tr, arabic_script: ar, hebrew_meaning: he, item_type: type, notes: n, plural_form: pl, lesson_id: l!.id, course_verified: cv, chatifai_verified: false }).select("id").single();
    if (error) throw error;
    const { error: e2 } = await sb.from("card_srs").insert({ card_id: data.id, direction: "he_to_ar" }); if (e2) throw e2;
  }
  console.log("✅ done");
})();
