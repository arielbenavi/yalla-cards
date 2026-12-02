// Fills plural_form on word cards that have none, from Madrasa's spoken-Arabic dictionary.
// A plural is taken only when Madrasa's exact result for the card's Hebrew meaning has the
// same Arabic (unpointed) as the card and lists "צורת הרבים". Ariel, 1.12: "לוודא שלכל כרטיס יש מילה יש רבים".
//   npx tsx scripts/madrasa-plurals.ts          dry run → scripts/data/madrasa-plurals-2026-12-02.json
//   npx tsx scripts/madrasa-plurals.ts --write  writes plural_form where it is still null
import { config } from "dotenv"; config({ path: ".env.local" });
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { norm } from "../lib/dialect-sources";
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
const OUT = "scripts/data/madrasa-plurals-2026-12-02.json";

const lines = (h: string) =>
  h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, "\n")
    .replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&").split("\n").map((l) => l.trim()).filter(Boolean);
const AR = /[؀-ۿ]/, HE = /[א-ת]/;
type Hit = { ar: string; tr: string; plAr: string; plTr: string; kind: string };

async function lookup(he: string): Promise<Hit[]> {
  for (let a = 0; a < 3; a++) {
    try {
      const html = await (await fetch(`https://milon.madrasafree.com/default.asp?searchString=${encodeURIComponent(he)}`)).text();
      const l = lines(html);
      const s = l.indexOf("בדיוק מה שחיפשתם."), e = l.indexOf("תוצאות אחרות", s + 1);
      if (s < 0) return [];
      const block = l.slice(s + 1, e > 0 ? e : undefined);
      const out: Hit[] = [];
      let cur: string[] = [];
      for (const x of block) {
        if (x === "למילה המלאה") {
          const i = cur.findIndex((y) => AR.test(y) && HE.test(cur[cur.indexOf(y) + 1] ?? ""));
          const p = cur.indexOf("צורת הרבים");
          if (i >= 0 && p > i && AR.test(cur[p + 1] ?? "") && HE.test(cur[p + 2] ?? ""))
            out.push({ ar: cur[i], tr: cur[i + 1], plAr: cur[p + 1], plTr: cur[p + 2], kind: cur.slice(0, i).join(" ") });
          cur = [];
        } else cur.push(x);
      }
      return out;
    } catch { await new Promise((r) => setTimeout(r, 2000)); }
  }
  return [];
}
// Madrasa writes ׳ for geresh and the Arabic shadda for the dagesh
const toDeck = (t: string) => t.replace(/׳/g, "'").replace(/ّ/g, "ּ").replace(/\s+/g, " ").trim();

(async () => {
  const all: any[] = []; let from = 0;
  for (;;) {
    const { data } = await sb.from("cards").select("id,translit_nikud,hebrew_meaning,arabic_script,plural_form").eq("item_type", "word").is("plural_form", null).range(from, from + 999);
    if (!data?.length) break; all.push(...data); from += 1000;
  }
  if (process.argv.includes("--write")) {
    const found = JSON.parse(fs.readFileSync(OUT, "utf8")) as { id: string; plural: string }[];
    const still = new Set(all.map((c) => c.id));
    let n = 0;
    for (const f of found) {
      if (!still.has(f.id)) continue;
      const { error } = await sb.from("cards").update({ plural_form: f.plural }).eq("id", f.id).is("plural_form", null);
      if (error) throw error; n++;
    }
    console.log("written", n); return;
  }
  const found: any[] = [];
  for (const [k, c] of all.entries()) {
    const ar = norm((c.arabic_script ?? "").split("/")[0]);
    if (!ar || ar.includes(" ")) continue;
    const glosses = (c.hebrew_meaning ?? "").replace(/\(.*?\)/g, "").split(/[,/;]/).map((g: string) => g.trim()).filter(Boolean).slice(0, 2);
    for (const g of glosses) {
      const hit = (await lookup(g)).find((h) => norm(h.ar) === ar);
      if (hit) { found.push({ id: c.id, card: c.translit_nikud, he: c.hebrew_meaning, madrasa: toDeck(hit.tr), plural: toDeck(hit.plTr), plAr: hit.plAr, kind: hit.kind }); break; }
      await new Promise((r) => setTimeout(r, 300));
    }
    if (k % 50 === 0) { console.log(`${k}/${all.length} found ${found.length}`); fs.writeFileSync(OUT, JSON.stringify(found, null, 1)); }
  }
  fs.writeFileSync(OUT, JSON.stringify(found, null, 1));
  console.log("done", all.length, "found", found.length);
})();
