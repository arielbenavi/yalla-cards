// Saves every playlist on /content with all its episodes to lib/playlists.json.
// YouTube's RSS feed (the fallback in /api/content/playlist) stops at 15 videos,
// so a 54-episode series showed only its last 15 (Ariel, 1.12: "סדרות שלמות").
//   npx tsx scripts/fetch-playlists.ts      (needs yt-dlp; rerun when a series gains episodes)
import { execFileSync } from "child_process";
import fs from "fs";
const YTDLP = process.env.YTDLP ?? `${process.env.HOME}/.local/bin/yt-dlp`;

// Many Makan playlists run newest first. The list is turned around when its episode
// numbers (or dates) mostly go down, so "the next episode" really is the next one.
const UNITS: [RegExp, number][] = [
  [/الأول|الاول/, 1], [/الثاني/, 2], [/الثالث/, 3], [/الرابع/, 4], [/الخامس/, 5], [/السادس/, 6],
  [/السابع/, 7], [/الثامن/, 8], [/التاسع/, 9], [/العاشر/, 10], [/الحادي|الواحد/, 1],
];
const TENS: [RegExp, number][] = [[/العشرون/, 20], [/الثلاثون/, 30], [/الأربعون|الاربعون/, 40], [/الخمسون/, 50]];
export function episodeNumber(title: string): { n: number; date: boolean } | null {
  const d = title.match(/(\d{1,2})\.(\d{1,2})\.(20\d\d)/);
  if (d) return { n: +d[3] * 10000 + +d[2] * 100 + +d[1], date: true };
  const m = title.match(/(?:حلقة|الحلقة|פרק|Episode)\s*(\d+)/i);
  if (m) return { n: +m[1], date: false };
  const o = title.match(/الحلقة\s+([^|]+)/)?.[1];
  if (!o) return null;
  const ten = TENS.find(([r]) => r.test(o))?.[1] ?? 0;
  const unit = UNITS.find(([r]) => r.test(o))?.[1] ?? 0;
  const n = ten + unit + (!ten && /عشر(?!ة|ون)/.test(o) && !/العاشر/.test(o) ? 10 : 0);
  return n ? { n, date: false } : null;
}
export function inOrder<T extends { name: string }>(list: T[]): T[] {
  const nums = list.map((v) => episodeNumber(v.name)).filter((x) => x !== null);
  if (nums.length < 2 || nums.length < list.length * 0.6) return list;
  let down = 0, up = 0;
  for (let i = 1; i < nums.length; i++) nums[i].n < nums[i - 1].n ? down++ : nums[i].n > nums[i - 1].n && up++;
  const ordered = down > up ? [...list].reverse() : list;
  // A list that mostly goes up can still hold one episode out of place (תפצ'לו ע(א)לעשא:
  // 8, 9, 7, 10). When no number repeats, the numbered episodes are sorted in their own
  // places; a promo or other unnumbered video stays where it was.
  // Dates are left alone: a wrong year in one title (05.01.2018 for 2019) would move it.
  if (nums.some((x) => x.date)) return ordered;
  const keys = ordered.map((v) => episodeNumber(v.name)?.n ?? null);
  const numbered = keys.filter((k) => k !== null);
  if (new Set(numbered).size !== numbered.length) return ordered;
  const slots = keys.flatMap((k, i) => (k === null ? [] : [i]));
  const sorted = slots.map((i) => ordered[i]).sort((a, b) => episodeNumber(a.name)!.n - episodeNumber(b.name)!.n);
  const out = [...ordered];
  slots.forEach((i, j) => (out[i] = sorted[j]));
  return out;
}

if (process.argv[1]?.endsWith("fetch-playlists.ts")) main();
function main() {
const ids = [...new Set([...fs.readFileSync("app/content/page.tsx", "utf8").matchAll(/playlistId: "([^"]+)"/g)].map((m) => m[1]))];
const before: Record<string, { name: string; url: string }[]> = fs.existsSync("lib/playlists.json") ? JSON.parse(fs.readFileSync("lib/playlists.json", "utf8")) : {};
const out: Record<string, { name: string; url: string }[]> = {};
for (const id of ids) {
  try {
    const raw = execFileSync(YTDLP, ["--flat-playlist", "--print", "%(id)s\t%(title)s", `https://www.youtube.com/playlist?list=${id}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const seen = new Set<string>();
    out[id] = inOrder(raw.trim().split("\n").filter(Boolean).map((l) => {
      const [v, ...t] = l.split("\t");
      return { name: t.join("\t"), url: `https://youtu.be/${v}` };
    }).filter((v) => v.name !== "NA" && !/^\[(Private|Deleted) video\]$/.test(v.name) && !seen.has(v.url) && seen.add(v.url)));
    console.log(id, out[id].length);
  } catch {
    // Keep what was saved before rather than lose a series over one failed request
    if (before[id]) out[id] = before[id];
    console.log(id, "failed");
  }
}
fs.writeFileSync("lib/playlists.json", JSON.stringify(out));
console.log("playlists", Object.keys(out).length);
}
