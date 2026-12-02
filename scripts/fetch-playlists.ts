// Saves every playlist on /content with all its episodes to lib/playlists.json.
// YouTube's RSS feed (the fallback in /api/content/playlist) stops at 15 videos,
// so a 54-episode series showed only its last 15 (Ariel, 1.12: "סדרות שלמות").
//   npx tsx scripts/fetch-playlists.ts      (needs yt-dlp; rerun when a series gains episodes)
import { execFileSync } from "child_process";
import fs from "fs";
const YTDLP = process.env.YTDLP ?? `${process.env.HOME}/.local/bin/yt-dlp`;
const ids = [...new Set([...fs.readFileSync("app/content/page.tsx", "utf8").matchAll(/playlistId: "([^"]+)"/g)].map((m) => m[1]))];
const out: Record<string, { name: string; url: string }[]> = {};
for (const id of ids) {
  try {
    const raw = execFileSync(YTDLP, ["--flat-playlist", "--print", "%(id)s\t%(title)s", `https://www.youtube.com/playlist?list=${id}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    out[id] = raw.trim().split("\n").filter(Boolean).map((l) => {
      const [v, ...t] = l.split("\t");
      return { name: t.join("\t"), url: `https://youtu.be/${v}` };
    }).filter((v) => !/^\[(Private|Deleted) video\]$/.test(v.name));
    console.log(id, out[id].length);
  } catch { console.log(id, "failed"); }
}
fs.writeFileSync("lib/playlists.json", JSON.stringify(out));
console.log("playlists", Object.keys(out).length);
