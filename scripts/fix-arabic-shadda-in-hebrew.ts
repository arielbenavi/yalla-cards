// The Arabic shadda (U+0651) was copied into Hebrew-letter text in some cards, and it renders as a
// broken box. Replace it with the Hebrew dagesh (U+05BC) where it follows a Hebrew letter or point.
// Arabic-script text is left as it is. Old values are saved to ~/Library/Logs/yalla/shadda-backup.json.
// Usage: npx tsx scripts/fix-arabic-shadda-in-hebrew.ts [--apply]
import { config } from "dotenv"; import { createClient } from "@supabase/supabase-js";
import { writeFileSync } from "fs"; import { homedir } from "os";
config({ path: ".env.local", quiet: true } as any);
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
const BAD = /([\u0590-\u05FF])\u0651/g;
const HAS = /[\u0590-\u05FF]\u0651/;
const fix = (s: string | null) => (s == null ? s : s.replace(BAD, "$1ּ").normalize("NFC"));
(async () => {
  const rows: { id: string; translit_nikud: string | null; notes: string | null }[] = [];
  for (let f = 0; ; f += 1000) { const { data, error } = await sb.from("cards").select("id,translit_nikud,notes").range(f, f + 999); if (error) throw error; rows.push(...data!); if (data!.length < 1000) break; }
  const todo = rows.filter((r) => HAS.test(r.translit_nikud ?? "") || HAS.test(r.notes ?? ""));
  for (const r of todo) console.log(r.translit_nikud, "→", fix(r.translit_nikud));
  console.log(`${todo.length} cards`);
  if (!process.argv.includes("--apply")) return;
  writeFileSync(`${homedir()}/Library/Logs/yalla/shadda-backup.json`, JSON.stringify(todo, null, 1));
  for (const r of todo) { const { error } = await sb.from("cards").update({ translit_nikud: fix(r.translit_nikud), notes: fix(r.notes) }).eq("id", r.id); if (error) throw error; }
  console.log("✅ done");
})();
