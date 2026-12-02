// Fills plural_form from MuFeed (4,475 entries on 2.12.26), only where a card has none: same Arabic and
// same meaning, picked one by one from scripts/mufeed/plurals_local.py. FSRS untouched.
import { config } from "dotenv"; config({ path: ".env.local" });
import { createClient } from "@supabase/supabase-js"; import fs from "fs";
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
const P: [string, string, string][] = [
  ["חַ'צֵם", "הנחה", "חֻ'צוּמַאת"], ["מַטְרַח", "מקום", "מַטַארֵח"], ["שַחְ'צִיֵּה", "אישיות", "שַחְ'צִיַּאת"],
  ["נַגַ'אח", "הצלחה", "נַגַ'אחַאת"], ["לֵיל", "לילה", "לַיַאלִי"], ["גֻ'זְדַאן", "ארנק", "גַ'זַאדִין"], ["רִיח", "רוח", "רְיַאח"],
  ["שִׁי", "דבר / משהו", "אַשְיַאא"], ["צַ'עַ'ט", "לחץ", "צְ'עוּט"], ["רַצִיף", "מדרכה", "אַרְצִפֵה"], ["תֻם", "פה", "תְמַאם"],
  ["אֻסְתַאד' / אֻסְתַאד'ֵה", "מורה, מר", "אַסַאתִדֵ'ה"], ["מְעַלֵּם / מְעַלְּמֵה", "מורה", "מְעַלְּמִין"], ["חַדִיקַה", "גינה", "חַדַאיֵק"],
  ["מַרְכַּז", "מרכז", "מַרַאכֵּז"], ["כַּאתֵבּ", "כותב", "כֻּתַּאבּ"], ["חַאלֵה", "מצב", "חַאלַאת"], ["אַזְמֵה", "פקק", "אַזְמַאת"],
  ["נִסְבֵּה", "יחס", "נִסַבּ"], ["שַרְט", "תנאי", "שְרוּט"], ["תִלְפִזְיוֹן", "טלוויזיה", "תַלְפִזְיוֹנַאת"], ["בֻּסְתַאן", "גן", "בַּסַאתִין"],
];
(async () => {
  const { data, error } = await sb.from("cards").select("id,translit_nikud,hebrew_meaning").eq("item_type", "word").is("plural_form", null).in("translit_nikud", P.map((p) => p[0]));
  if (error) throw error;
  const done: object[] = [];
  for (const [tr, he, plural] of P) {
    const c = data!.filter((x) => x.translit_nikud === tr && x.hebrew_meaning.startsWith(he));
    if (c.length !== 1) { console.log("skip", tr, c.length); continue; }
    const r = await sb.from("cards").update({ plural_form: plural }).eq("id", c[0].id).is("plural_form", null); if (r.error) throw r.error;
    done.push({ ...c[0], plural_before: null, plural });
  }
  if (done.length) fs.writeFileSync("scripts/data/mufeed-plurals-2026-12-02-backup.json", JSON.stringify(done, null, 1));
  console.log("written", done.length);
})();
