// One word per hour for the lock-screen widget. Pure, and reads nothing about FSRS beyond the
// order the route gives it. The phone keeps the list, so it works offline until the list ends.
export type WidgetWord = { he: string; nikud: string; ar: string };
export type HourWord = WidgetWord & { hour: number }; // hour = hours since 1970, UTC

const HOUR = 3_600_000;
// Hours of the day that get a fitting word when the deck has one (Ariel's idea, 26.12)
const THEMES: [hours: number[], words: string[]][] = [
  [[6, 7], ["בוקר"]],
  [[8, 9], ["קפה"]],
  [[12, 13], ["צהריים"]],
  [[18, 19, 20], ["ערב", "הערב"]],
  [[22, 23], ["לילה", "לישון"]],
];
const wordsOf = (he: string) => he.split(/[^֐-׿]+/);

/** Three short lines are all a lock-screen widget holds. Other people see the screen: nothing marked (גס). */
export const fitsWidget = (w: WidgetWord) => w.nikud.replace(/[֑-ׇ]/g, "").length <= 18 && w.he.length <= 26 && !/גס[ה]?\)/.test(w.he);

// Small, stable hash: the same hour gives the same place in the list
function hash(n: number): number {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

const DAY = 24 * HOUR;

/**
 * Cards to show, by id: the ones graded "שוב", where a fresh grade counts more (half after a week)
 * and every repeat adds up. Words Ariel misses now come before words that were hard long ago.
 */
export function againIds(log: { card_srs_id: string; reviewed_at: string }[], now: number): string[] {
  const score = new Map<string, number>();
  for (const r of log) {
    const days = Math.max(0, now - Date.parse(r.reviewed_at)) / DAY;
    score.set(r.card_srs_id, (score.get(r.card_srs_id) ?? 0) + 0.5 ** (days / 7));
  }
  return [...score].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([id]) => id);
}

/** The "שוב" words first, then the hardest ones until there are `size`. Each word once, all fit the widget. */
export function widgetPool(again: WidgetWord[], hardest: WidgetWord[], size = 60): WidgetWord[] {
  const seen = new Set<string>();
  return [...again, ...hardest].filter((w) => fitsWidget(w) && !seen.has(w.nikud) && seen.add(w.nikud)).slice(0, size);
}

/**
 * `hard`: words to show at any hour. `all`: where the words that fit the time of day come from.
 * `tzOffsetMin` is the phone's `getTimezoneOffset()`. No word repeats until the list runs out.
 */
export function widgetWords(hard: WidgetWord[], all: WidgetWord[], now: number, tzOffsetMin: number, count = 48): HourWord[] {
  const pool = hard.filter(fitsWidget);
  const themed = all.filter(fitsWidget);
  const used = new Set<string>();
  const out: HourWord[] = [];
  for (let i = 0; i < count; i++) {
    const hour = Math.floor(now / HOUR) + i;
    const local = new Date(hour * HOUR - tzOffsetMin * 60_000).getUTCHours();
    const theme = THEMES.find(([hours]) => hours.includes(local))?.[1];
    const unused = (list: WidgetWord[]) => list.filter((w) => !used.has(w.nikud));
    let from = theme ? unused(themed.filter((w) => wordsOf(w.he).some((x) => theme.includes(x)))) : [];
    if (!from.length) from = unused(pool);
    if (!from.length) {
      used.clear();
      from = pool;
    }
    if (!from.length) break;
    const w = from[hash(hour) % from.length];
    used.add(w.nikud);
    out.push({ hour, he: w.he, nikud: w.nikud, ar: w.ar });
  }
  return out;
}
