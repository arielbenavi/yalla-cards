// Preply Roa K. 8 (2.1.2027): the quiz Roaa gave. Skips a card whose Arabic letters are already in the deck.
// Usage: npx tsx scripts/insert-roa-quiz-2027-01-02.ts [--apply]
import { config } from "dotenv"; import { createClient } from "@supabase/supabase-js";
import { ROWS } from "./data/roa-quiz-2027-01-02";
config({ path: ".env.local" });
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
const APPLY = process.argv.includes("--apply");
const TITLE = "Preply Roa K. 8";
const key = (s: string) => (s ?? "").replace(/[\u064B-\u0652\u0640؟?!.,،]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
(async () => {
  const have = new Map<string, string>();
  for (let f = 0; ; f += 1000) {
    const { data, error } = await sb.from("cards").select("arabic_script,hebrew_meaning").order("id").range(f, f + 999);
    if (error) throw error;
    for (const c of data!) have.set(key(c.arabic_script), c.hebrew_meaning);
    if (data!.length < 1000) break;
  }
  const fresh = ROWS.filter(([, ar]) => { const h = have.get(key(ar)); if (h) console.log("skip (exists)", ar, "=", h); return !h; });
  console.log(`new ${fresh.length} of ${ROWS.length}`);
  if (!APPLY) return;
  let { data: l } = await sb.from("lessons").select("id").eq("title", TITLE).maybeSingle();
  if (!l) { const r = await sb.from("lessons").insert({ title: TITLE, source: "preply", meeting: 8, date: "2027-01-02" }).select("id").single(); if (r.error) throw r.error; l = r.data; }
  for (const [nikud, arabic, hebrew, type, note, plural] of fresh) {
    const { data, error } = await sb.from("cards").insert({ translit_nikud: nikud, hebrew_meaning: hebrew, arabic_script: arabic, notes: note, plural_form: plural, item_type: type, lesson_id: l!.id, chatifai_verified: false }).select("id").single();
    if (error) throw error;
    const { error: e2 } = await sb.from("card_srs").insert({ card_id: data.id, direction: "he_to_ar" });
    if (e2) throw e2;
  }
  console.log("done");
})();
