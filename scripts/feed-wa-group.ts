/**
 * Puts what Ariel shared in his WhatsApp group "ערבית" into /feed (scripts/data/feed-wa-group-2026-12-12.ts):
 * - clips saved on this Mac: copied to the private recordings bucket, a /watch item with its lines, and a
 *   feed post that plays the clip and marks the words of the line being spoken;
 * - Instagram and Facebook reels: a feed post that shows the reel in its own player.
 *   npx tsx scripts/feed-wa-group.ts            # dry run: checks every line
 *   npx tsx scripts/feed-wa-group.ts --apply
 *   npx tsx scripts/feed-wa-group.ts --apply --embeds   # reels only, reads no WhatsApp file
 * Safe to rerun (upserts by slug and by platform + post_id). Additive: touches no card and no FSRS row.
 */
import { config } from "dotenv";
import { readFileSync } from "fs";
import { homedir } from "os";
import { join } from "path";
import { createClient } from "@supabase/supabase-js";
import { withFiles } from "../lib/storage";
import { translitKey } from "../lib/word-lookup";
import { clips, embeds } from "./data/feed-wa-group-2026-12-12";
config({ path: ".env.local" });
const sb = withFiles(createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } }));
const APPLY = process.argv.includes("--apply");
const WA_ROOT = join(homedir(), "Library/Group Containers/group.net.whatsapp.WhatsApp.shared");
const SERIES = "מקבוצת ערבית בווטסאפ";
const SOURCE = "WhatsApp group ערבית; Groq whisper times; Claude translit (ניקוד משוער)";

export const embedUrl = (platform: string, url: string) =>
  platform === "instagram"
    ? `${url}embed/`
    : `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&width=320`;

(async () => {
  const built = clips.map((c) => {
    const words: { ar: string; t: string; he: string }[] = [];
    const cues: { s: number; e: number; from: number; to: number; he: string }[] = [];
    for (const [s, e, ar, t, he, gl] of c.lines) {
      const a = ar.replace(/[؟?]/g, "").split(/\s+/), tt = t.split(/\s+/), g = gl.split(" / ");
      if (a.length !== tt.length || a.length !== g.length) throw new Error(`${c.slug} ${s}: ${a.length} ar, ${tt.length} translit, ${g.length} meanings`);
      if (/[ً-ْ]/.test(t)) throw new Error(`${c.slug} ${s}: Arabic marks in Hebrew-letter text`);
      cues.push({ s, e, from: words.length, to: words.length + a.length - 1, he });
      a.forEach((w, i) => words.push({ ar: w, t: tt[i], he: g[i] }));
    }
    return { c, words, cues };
  });
  for (const { c, words } of built) console.log(`${c.slug}: ${c.lines.length} lines, ${words.length} words`);
  console.log(`${embeds.length} embeds`);
  if (!APPLY) return console.log("dry run: pass --apply");

  for (const [n, { c, words, cues }] of process.argv.includes("--embeds") ? [] : [...built.entries()]) {
    const storage_path = `media/${c.slug}.mp4`;
    const { error: upErr } = await sb.storage.from("recordings").upload(storage_path, readFileSync(join(WA_ROOT, c.file)), { upsert: true, contentType: "video/mp4" });
    if (upErr) throw upErr;
    const glosses: Record<string, string> = {};
    for (const w of words) glosses[translitKey(w.t)] ??= w.he;
    const { data: item, error } = await sb.from("media_items").upsert(
      { slug: c.slug, title: c.title, storage_path, source_url: c.url, duration_sec: c.lines.at(-1)![1], glosses, series: SERIES, sort: n + 1, notes: `כתוביות אוטומטיות, לא מאומתות. ${c.note}` },
      { onConflict: "slug" },
    ).select("id").single();
    if (error) throw error;
    await sb.from("media_segments").delete().eq("item_id", item.id);
    const { error: segErr } = await sb.from("media_segments").insert(c.lines.map(([s, e, ar, t, he], idx) => ({
      item_id: item.id, idx, start_sec: s, end_sec: e, ar, translit: t, he, verified: false, source: SOURCE,
    })));
    if (segErr) throw segErr;
    const { error: postErr } = await sb.from("feed_posts").upsert({
      platform: "whatsapp", post_id: c.slug, author: c.author, author_name: c.author_name, url: c.url, posted_at: c.posted_at,
      ar: c.lines.map((l) => l[2]).join(" "), translit: c.lines.map((l) => l[3]).join(" "), he: c.lines.map((l) => l[4]).join(" "),
      words, cues, media_slug: c.slug, hidden: false, source: SOURCE,
    }, { onConflict: "platform,post_id" });
    if (postErr) throw postErr;
    console.log("✅", c.slug);
  }
  const { error } = await sb.from("feed_posts").upsert(embeds.map((e) => ({
    platform: e.platform, post_id: e.post_id, author: e.author, author_name: e.author_name, url: e.url, posted_at: e.posted_at,
    ar: "", translit: null, he: e.he, words: [], embed_url: embedUrl(e.platform, e.url), hidden: false, source: "WhatsApp group ערבית",
  })), { onConflict: "platform,post_id" });
  if (error) throw error;
  console.log(`✅ ${embeds.length} embeds`);
})().catch((e) => { console.error(e); process.exit(1); });
