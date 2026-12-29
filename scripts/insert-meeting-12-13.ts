// Meetings 12 + 13 (book pp. 190–216, Ronen's slides, the recording of 15.12.26): cards, grammar tables, translation drills.
// Skips words the deck already has (by Arabic). FSRS untouched apart from each new card's own card_srs row.
//   npx tsx scripts/insert-meeting-12-13.ts [--apply] [--cards-only]   (--cards-only leaves the grammar tables and drills as they are)
import { config } from "dotenv"; import { createClient } from "@supabase/supabase-js";
import { ROWS as R12, type Row } from "./data/meeting-12"; import { ROWS as R13A } from "./data/meeting-13"; import { MORE } from "./data/meeting-13-more"; import { PRACTICE } from "./data/meeting-13-practice";
import { PARADIGMS } from "./data/paradigms-12-13";
config({ path: ".env.local" });
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
const R13: Row[] = [...R13A, ...MORE, ...PRACTICE];
const APPLY = process.argv.includes("--apply");
const na = (s: string) => (s ?? "").replace(/[ً-ْـ؟?!،,.\s–()-]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
/** Same Arabic letters, different word: insert anyway (once: a rerun finds its own card by the pointing). */
const FORCE = new Set<string>([
  "אַמֵר", "עַמַל", "קַאם / יְקִים", "דַאר / יְדוּר", "חַכַּא / יִחְכִּי", "בַּנַא / יִבְּנִי", "שַוַא / יִשְוִי", "סִוִי / יִסְוַא", "שִפִי / יִשְפַא", "עִמִי / יִעְמַא",
  "אַח'וּה", "רִבֵּח", "מַזֵח", "מֻנַאוַבֵּה / שִפְת", "וִחְדֵה", "עַם",
  "אַחְ'רַס", "אִחְ'רֵס!", "חַ'וַּף / יִחַ'וֵּף", "טַ'בַּט / יִטַ'בֵּט",
]);
(async () => {
  const all: { arabic_script: string | null; translit_nikud: string; hebrew_meaning: string }[] = [];
  for (let f = 0; ; f += 1000) { const { data, error } = await sb.from("cards").select("id,arabic_script,translit_nikud,hebrew_meaning").order("id").range(f, f + 999); if (error) throw error; all.push(...data!); if (data!.length < 1000) break; }
  const have = new Map<string, string>();
  const add = (ar: string | null, d: string) => { for (const p of [ar ?? "", ...(ar ?? "").split("/")]) if (na(p) && !have.has(na(p))) have.set(na(p), d); };
  for (const c of all) add(c.arabic_script, `${c.translit_nikud} = ${c.hebrew_meaning}`);
  const pick = (rows: Row[]) => rows.filter(([tr, ar, he]) => {
    const k = FORCE.has(tr) && !all.some((c) => c.translit_nikud === tr && c.arabic_script === ar) ? undefined : [ar, ...ar.split("/")].map(na).find((x) => x && have.has(x));
    if (k) console.log("skip", tr, "=", he, "←", have.get(k)); else add(ar, `${tr} = ${he}`);
    return !k;
  });
  for (const [title, date, meeting, rows] of [["מפגש 12", "2026-12-08", 12, R12], ["מפגש 13", "2026-12-15", 13, R13]] as const) {
    const fresh = pick(rows as Row[]);
    console.log(`${title}: new ${fresh.length} of ${rows.length}`);
    if (!APPLY) continue;
    let { data: l } = await sb.from("lessons").select("id").eq("title", title).maybeSingle();
    if (!l) { const r = await sb.from("lessons").insert({ title, date, source: "book", meeting }).select("id").single(); if (r.error) throw r.error; l = r.data; }
    for (const [tr, ar, he, type, n, pl, cv] of fresh) {
      const { data, error } = await sb.from("cards").insert({ translit_nikud: tr, arabic_script: ar, hebrew_meaning: he, item_type: type, notes: n, plural_form: pl, lesson_id: l!.id, course_verified: cv, chatifai_verified: false }).select("id").single();
      if (error) throw error;
      const { error: e2 } = await sb.from("card_srs").insert({ card_id: data.id, direction: "he_to_ar" }); if (e2) throw e2;
    }
  }
  console.log("paradigms", PARADIGMS.map((x) => x.slug).join(" "));
  if (APPLY && !process.argv.includes("--cards-only")) for (const x of PARADIGMS) {
    const d = await sb.from("paradigms").delete().eq("slug", x.slug).eq("meeting", x.meeting); if (d.error) throw d.error; // only our own slugs, so a rerun replaces them
    const r = await sb.from("paradigms").insert(x); if (r.error) throw r.error;
  }
  console.log(APPLY ? "✅ done" : "dry run");
})();
