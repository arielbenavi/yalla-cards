// Writes mobile/ios/App/YallaWidget/words.json for the lock-screen widget: the address, the
// read-only key and a first list of words. Not in git. The build scripts run it.
//   node mobile/widget-words.mjs
// WIDGET_KEY in .env.local is the key of the live site (the site shows it at /admin/widget).
// It never stops a build: with no network the older words stay, and the widget asks the site itself.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const file = "mobile/ios/App/YallaWidget/words.json";
const url = "https://yalla-cards.vercel.app/api/widget";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

let old = {};
try {
  old = JSON.parse(readFileSync(file, "utf8"));
} catch {} // first build
const key = process.env.WIDGET_KEY ?? old.key ?? "";
let words = old.words ?? [];
try {
  const res = await fetch(`${url}?tz=${new Date().getTimezoneOffset()}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`the site answered ${res.status}`);
  words = (await res.json()).words;
} catch (e) {
  console.log(`! widget: no new words (${e.message}), keeping ${words.length}`);
}
writeFileSync(file, JSON.stringify({ url, key, words }));
console.log(`widget: ${words.length} words`);
