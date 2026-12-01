// Meeting 11 class (slides + Ariel list) → lesson "מפגש 11" (book, meeting 11). Skips words the deck already has (by Arabic).
// FSRS untouched apart from each new card's own card_srs row.
//   npx tsx scripts/insert-meeting-11-class.ts [--apply]
import { config } from "dotenv"; import { createClient } from "@supabase/supabase-js";
import { ROWS } from "./data/meeting-11-class";
config({ path: ".env.local" });
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
const APPLY = process.argv.includes("--apply");
const na = (s: string) => (s ?? "").replace(/[ً-ْـ؟?!،,.\s–()-]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
(async () => {
  const all: { id: string; arabic_script: string | null; translit_nikud: string; hebrew_meaning: string; notes: string | null }[] = [];
  for (let f = 0; ; f += 1000) { const { data, error } = await sb.from("cards").select("id,arabic_script,translit_nikud,hebrew_meaning,notes").range(f, f + 999); if (error) throw error; all.push(...data!); if (data!.length < 1000) break; }
  const have = new Map<string, string>();
  for (const c of all) for (const p of [c.arabic_script ?? "", ...(c.arabic_script ?? "").split("/")]) if (na(p)) have.set(na(p), `${c.translit_nikud} = ${c.hebrew_meaning}`);
  const FORCE = new Set(["דַאר / יִדִיר"]); // homograph: دار = house
  const fresh = ROWS.filter(([tr, ar]) => { if (FORCE.has(tr)) return true; const k = [ar, ...ar.split("/")].map(na).find((x) => x && have.has(x)); if (k) console.log("skip", tr, "←", have.get(k)); return !k; });
  console.log(`new ${fresh.length} of ${ROWS.length}`);
  if (!APPLY) return;
  const T = "מפגש 11";
  let { data: l } = await sb.from("lessons").select("id").eq("title", T).maybeSingle();
  if (!l) { const r = await sb.from("lessons").insert({ title: T, date: "2026-12-01", source: "book", meeting: 11 }).select("id").single(); if (r.error) throw r.error; l = r.data; }
  for (const [tr, ar, he, type, n, pl, cv] of fresh) {
    const { data, error } = await sb.from("cards").insert({ translit_nikud: tr, arabic_script: ar, hebrew_meaning: he, item_type: type, notes: n, plural_form: pl ?? null, lesson_id: l!.id, course_verified: cv, chatifai_verified: false }).select("id").single();
    if (error) throw error;
    const { error: e2 } = await sb.from("card_srs").insert({ card_id: data.id, direction: "he_to_ar" }); if (e2) throw e2;
  }
  const u = await sb.from("cards").update({ hebrew_meaning: "מחנה (אוהלים); מחנה פליטים" }).eq("translit_nikud", "מֻחַ'יַּם").eq("hebrew_meaning", "מחנה (אוהלים)"); if (u.error) throw u.error;
  console.log("✅ done");
})();
