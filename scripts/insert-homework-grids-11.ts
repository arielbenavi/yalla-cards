// Adds the meeting 11 conjugation homework (book pp. 324–326) to the inflection drill. Additive and rerunnable:
// replaces only its own hw11_* slugs.
import { config } from "dotenv"; import { createClient } from "@supabase/supabase-js";
import { GRIDS11 } from "./data/homework-11-grids";
config({ path: ".env.local" });
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
(async () => {
  for (const g of GRIDS11) { await sb.from("paradigms").delete().eq("slug", g.slug); const { error } = await sb.from("paradigms").insert(g); if (error) throw error; }
  console.log("✅", GRIDS11.length, "paradigms");
})();
