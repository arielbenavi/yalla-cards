// The 50 most frequent verbs in MuFeed's video subtitles (scripts/data/top-verbs-2026-11-28.json:
// rank, MuFeed entry, deck status on 28.11). Ariel wants these learned first.
//   npx tsx scripts/top-verbs.ts [--apply]           adds the verbs with no card (טַלַבּ / יֻטְלֹבּ), due first
//   npx tsx scripts/top-verbs.ts --front [--apply]   ALSO moves the never-reviewed verb cards (state 0, reps 0)
//                                                    to the front: due only, backup in scripts/data/top-verbs-due-backup.json
import { config } from "dotenv"; import { readFileSync, writeFileSync } from "fs"; import { createClient } from "@supabase/supabase-js";
config({ path: ".env.local" });
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
const APPLY = process.argv.includes("--apply"), FRONT = process.argv.includes("--front");
type V = { rank: number; ar: string; ar_pres: string; tr: string; tr_pres: string; he: string; st: string; srs_ids: string[] };
const verbs: V[] = JSON.parse(readFileSync("scripts/data/top-verbs-2026-11-28.json", "utf8"));
const due = (rank: number) => new Date(Date.UTC(2026, 0, 1) + rank * 1000).toISOString();
const ADD: Record<string, { tr: string; he: string }> = { "طَلَب": { tr: "טַלַבּ / יֻטְלֹבּ", he: "ביקש, הזמין (עבר / הווה)" } };
(async () => {
  const { data: l } = await sb.from("lessons").select("id").eq("title", "מילים נפוצות").single();
  for (const v of verbs.filter((v) => v.st === "MISSING")) {
    const a = ADD[v.ar]; if (!a) { console.log("no data for", v.ar); continue; }
    console.log("+", a.tr);
    if (!APPLY) continue;
    const { data, error } = await sb.from("cards").insert({ translit_nikud: a.tr, arabic_script: `${v.ar} / ${v.ar_pres}`, hebrew_meaning: a.he, item_type: "word", notes: `מופיד. פועל מספר ${v.rank} בשכיחות בסרטונים של מופיד`, lesson_id: l!.id, chatifai_verified: false, mufeed_verified: true }).select("id").single();
    if (error) throw error;
    const { error: e2 } = await sb.from("card_srs").insert({ card_id: data.id, direction: "he_to_ar", due: due(v.rank) }); if (e2) throw e2;
  }
  if (!FRONT) return;
  const ids = verbs.flatMap((v) => v.srs_ids.map((id) => ({ id, rank: v.rank })));
  const { data: rows, error } = await sb.from("card_srs").select("id,due,state,reps").in("id", ids.map((x) => x.id)); if (error) throw error;
  const move = rows!.filter((r) => r.state === 0 && r.reps === 0 && new Date(r.due) > new Date(Date.UTC(2026, 0, 2)));
  console.log(`front: ${move.length} never-reviewed verb cards`);
  if (!APPLY) return;
  writeFileSync("scripts/data/top-verbs-due-backup.json", JSON.stringify(move, null, 1));
  for (const r of move) { const { error: e } = await sb.from("card_srs").update({ due: due(ids.find((x) => x.id === r.id)!.rank) }).eq("id", r.id); if (e) throw e; }
  console.log("✅ moved");
})();
