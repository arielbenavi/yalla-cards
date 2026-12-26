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

/** Three short lines are all a lock-screen widget holds. */
export const fitsWidget = (w: WidgetWord) => w.nikud.replace(/[֑-ׇ]/g, "").length <= 18 && w.he.length <= 26;

// Small, stable hash: the same hour gives the same place in the list
function hash(n: number): number {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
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
