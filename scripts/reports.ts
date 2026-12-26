// The reports Ariel sent from the button on every screen, with the screen of each one.
//
//   npx tsx scripts/reports.ts              open reports; screenshots are saved to .reports/ (gitignored)
//   npx tsx scripts/reports.ts --done ID…   closes reports that were dealt with (first 8 characters are enough)
import { mkdirSync, writeFileSync } from "node:fs";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { withFiles } from "../lib/storage";

config({ path: ".env.local", quiet: true });
const sb = withFiles(createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
  realtime: { transport: class {} as never },
}));

async function main() {
  const { data, error } = await sb
    .from("notes")
    .select("id, body, context, screenshot_path, created_at")
    .eq("status", "open")
    .eq("tag", "דיווח")
    .order("created_at");
  if (error) throw error;

  if (process.argv.includes("--done")) {
    for (const short of process.argv.slice(process.argv.indexOf("--done") + 1)) {
      const hits = data.filter((n) => n.id.startsWith(short));
      if (short.length < 8 || hits.length !== 1) throw new Error(`${short}: ${hits.length} open reports match`);
      const { error: e } = await sb.from("notes").update({ status: "done", updated_at: new Date().toISOString() }).eq("id", hits[0].id);
      if (e) throw e;
      console.log(`closed ${short}: ${hits[0].body.slice(0, 60)}`);
    }
    return;
  }

  console.log(`${data.length} open reports`);
  for (const n of data) {
    const c = (n.context ?? {}) as Record<string, unknown>;
    console.log(`\n── ${n.id.slice(0, 8)} · ${new Date(n.created_at).toLocaleString("he-IL")} · ${c.path ?? "?"}\n${n.body}`);
    if (n.screenshot_path) {
      const { data: file, error: e } = await sb.storage.from("reports").download(n.screenshot_path);
      if (file) {
        mkdirSync(".reports", { recursive: true });
        writeFileSync(`.reports/${n.screenshot_path}`, Buffer.from(await file.arrayBuffer()));
        console.log(`  screenshot: .reports/${n.screenshot_path}`);
      } else console.log(`  screenshot failed: ${e?.message}`);
    }
    if ((c.cards as string[] | undefined)?.length) console.log(`  cards: ${(c.cards as string[]).join(", ")}`);
    if ((c.errors as string[] | undefined)?.length) console.log(`  errors: ${(c.errors as string[]).join(" · ")}`);
    console.log(`  ${c.viewport} · scroll ${c.scroll} · build ${c.build} · ${c.online ? "online" : "offline"}\n  on screen: ${c.text}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
