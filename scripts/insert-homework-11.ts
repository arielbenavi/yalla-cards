// Adds the meeting 11 translation homework (book pp. 327–328) to /translate (paradigms, data.type = translation_drill).
// Additive and rerunnable: replaces only its own slug. The conjugation grids (pp. 324–326) are not in yet.
import { config } from "dotenv"; import { createClient } from "@supabase/supabase-js";
import { HW11 } from "./data/homework-11";
config({ path: ".env.local" });
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
const SLUG = "book_translation_p327";
(async () => {
  const data = { type: "translation_drill", dir: "he_to_ar", title: "משפטים לתרגום מעברית לערבית — מפגש 11", source: "עמ' 327–328 (תרגיל אישי, הפתרון מודפס בספר)", items: HW11 };
  await sb.from("paradigms").delete().eq("slug", SLUG);
  const { error } = await sb.from("paradigms").insert({ meeting: 11, slug: SLUG, data });
  if (error) throw error;
  console.log("✅", SLUG, HW11.length);
})();
