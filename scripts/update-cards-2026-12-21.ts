// 21.12.26: plurals from Ronen's vocabulary slides (meeting 13) on cards that lacked them, notes, and one meaning. Backup first; card_srs untouched.
//   npx tsx scripts/update-cards-2026-12-21.ts [--apply]
import { config } from "dotenv"; import { createClient } from "@supabase/supabase-js"; import { existsSync, readFileSync, writeFileSync } from "fs";
config({ path: ".env.local" });
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
const APPLY = process.argv.includes("--apply");
const BACKUP = "scripts/data/cards-backup-2026-12-21.json";
/** pointing, Hebrew meaning, plural to fill if empty, note to append, new Hebrew meaning */
const EDITS: [string, string, string | null, string | null, string?][] = [
  ["קַאדֵר", "יכול", "קַאדְרִין", null],
  ["מֻסַאעַדֵה", "עזרה", "מֻסַאעַדַאת", null],
  ["רַאס", "ראש", null, "רבים גם: רֻאוּס (מפגש 13)"],
  ["חֵ'ימֵה", "אוהל", null, "רבים גם: חְ'יַאם (מפגש 13)"],
  ["מַוְעֵד / מַוַאעִיד", "מועד, פגישה / מועדים", null, "גם תאריך, וגם תור (לרופא). במצגת של מפגש 13 הרבים: מַוַאעֵד"],
  ["חַ'לִּי (א)לְחֻ'בֵּז לַלְחַ'בַּאז", "השאר את הלחם לאופה (אל תתעסק במה שאתה לא מבין בו)", null, "הפתגם לא מופיע במופיד (נבדק 21.12.26)"],
  ["חְ'סַארַה", "הפסד", null, null, "הפסד; חבל"], // MuFeed: הפסד, חבל
  ["מַקְבּוּל", "מספיק, עובר (ציון)", null, null, "מקובל; מספיק, עובר (ציון)"], // Ariel, 16.12
  ["פַאכְּהַה", "פרי", null, "רבים גם: פַוַאכֵּה (מופיד)"],
];
(async () => {
  const old: any[] = [], todo: [string, any][] = [];
  for (const [tr, he, pl, n, he2] of EDITS) {
    const { data, error } = await sb.from("cards").select("*").eq("translit_nikud", tr).in("hebrew_meaning", he2 ? [he, he2] : [he]); if (error) throw error;
    if (data!.length !== 1) throw new Error(`${tr}: ${data!.length} cards`);
    const c = data![0], u: any = {};
    if (pl && !c.plural_form) u.plural_form = pl;
    if (n && !(c.notes ?? "").includes(n)) u.notes = [c.notes, n].filter(Boolean).join("\n");
    if (he2 && c.hebrew_meaning !== he2) u.hebrew_meaning = he2;
    if (Object.keys(u).length) { old.push(c); todo.push([c.id, u]); console.log(tr, u); }
  }
  if (!APPLY || !todo.length) return console.log(`${todo.length} to change${APPLY ? "" : " (dry run)"}`);
  if (existsSync(BACKUP)) old.unshift(...JSON.parse(readFileSync(BACKUP, "utf8"))); // keep earlier originals
  writeFileSync(BACKUP, JSON.stringify(old, null, 1));
  for (const [id, u] of todo) { const { error } = await sb.from("cards").update(u).eq("id", id); if (error) throw error; }
  console.log(`✅ ${todo.length}`);
})();
