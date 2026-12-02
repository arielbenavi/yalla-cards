// 2.12.26: plurals now show in the review, so (1) the plurals an earlier pass gave to verbs and
// particles (a noun of the same Arabic letters: דַרַס "studied" had דֻרוּס "lessons") are removed,
// (2) a few more from MuFeed, matched by sound and meaning. FSRS untouched; backup in scripts/data.
import { config } from "dotenv"; config({ path: ".env.local" });
import { createClient } from "@supabase/supabase-js"; import fs from "fs";
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
const WRONG: [string, string][] = [
  ["רִבֵּח / בִּרְבַּח", "אַרְבַּאח"], ["רִבֵּח", "אַרְבַּאח"], ["סַוַּק / בִּסַוֵּק", "אַסְוַאק"], ["דַחַ'ל", "דֻח'וּל"], ["פַחַצ", "פֻחוּצַאת"],
  ["דַרַס", "דֻרוּס"], ["חַלַק", "חְלוּק"], ["צַוַּת", "אַצְוַאת"], ["אַמַר", "אֻמוּר"], ["חַגַ'ז", "חְג'וּזַאת"], ["חַכַּם", "חֻכַּאם"],
  ["עַאדַתַן", "עַאדַאת"], ["אַיֵּה / אַנִי؟", "אַאיַאת"], ["חַ'יר?", "חֵ'ירַאת"],
];
const ADD: [string, string, string][] = [
  ["מוֹל, מְגַ'מַּע", "קניון", "מוֹלַאת"], ["גֻ'זְדַאן", "ארנק", "גַ'זַאדִין"], ["זַמַאן", "תקופה", "אַזְמִנֵה"], ["גִ'סְם", "גוף", "אַגְ'סַאם"],
  ["גַרְסוֹן", "מלצר", "גַרְסוֹנִיֵּה"], ["קַעְדֶה", "ישיבה", "קַעְדַאת"], ["מֻדֶּה", "תקופה", "מֻדַד"],
];
(async () => {
  const { data, error } = await sb.from("cards").select("id,translit_nikud,hebrew_meaning,plural_form").eq("item_type", "word").in("translit_nikud", [...WRONG, ...ADD].map((x) => x[0]));
  if (error) throw error;
  const log: object[] = [];
  const set = async (c: { id: string; plural_form: string | null }, plural: string | null) => {
    const r = await sb.from("cards").update({ plural_form: plural }).eq("id", c.id); if (r.error) throw r.error;
    log.push({ ...c, plural_after: plural });
  };
  for (const [tr, pl] of WRONG) { const c = data!.filter((x) => x.translit_nikud === tr && x.plural_form === pl); if (!c.length) console.log("not found", tr); for (const x of c) await set(x, null); }
  for (const [tr, he, pl] of ADD) { const c = data!.filter((x) => x.translit_nikud === tr && x.hebrew_meaning.startsWith(he) && !x.plural_form); if (!c.length) console.log("not found", tr); for (const x of c) await set(x, pl); }
  if (log.length) fs.writeFileSync("scripts/data/fix-plurals-2026-12-02-backup.json", JSON.stringify(log, null, 1));
  console.log("changed", log.length);
})();
