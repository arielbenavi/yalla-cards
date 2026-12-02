/**
 * Every playlist on /content has its whole list saved, in story order.
 *
 * Run: npx tsx tests/unit/playlists.test.ts
 */
import assert from "node:assert";
import fs from "node:fs";
import saved from "../../lib/playlists.json";

const lists = saved as Record<string, { name: string; url: string }[]>;
const ids = [...new Set([...fs.readFileSync("app/content/page.tsx", "utf8").matchAll(/playlistId: "([^"]+)"/g)].map((m) => m[1]))];
for (const id of ids) {
  assert.ok(lists[id]?.length, `${id} is not in lib/playlists.json: run npx tsx scripts/fetch-playlists.ts`);
  assert.equal(new Set(lists[id].map((v) => v.url)).size, lists[id].length, `${id} repeats a video`);
  assert.ok(!lists[id].some((v) => v.name === "NA"), `${id} lists a private video`);
}
// הכוורת is newest first on YouTube; here episode 2 comes before 3
const hive = lists["PL1QztFTkh_ccaqJtjeG4dqoLH3u4IRSun"].map((v) => v.name);
const at = (s: string) => hive.findIndex((n) => n.trim().endsWith(s));
assert.ok(at("الحلقة الثانية") >= 0 && at("الحلقة الثانية") < at("الحلقة الثالثة"), "episodes out of order");
console.log("✅ playlists");
