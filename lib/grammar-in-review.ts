/**
 * Grammar tables inside each daily review (docs/grammar-in-review.md).
 * Off switch: set GRAMMAR_IN_REVIEW to false. Nothing here touches FSRS.
 */
export const GRAMMAR_IN_REVIEW = true;

/** A daily queue longer than this gets six tables instead of three. */
export const GRAMMAR_LONG_QUEUE = 60;

/** Never two tables closer than this many cards (e.g. after grading a lot on another device). */
export const GRAMMAR_MIN_GAP = 4;

export type GrammarSet = {
  id: string;
  group: string;
  title: string;
  subtitle: string | null;
  slots: { person: string; answer: string }[];
};

export type GrammarCache = {
  saved_at: string;
  current_meeting: number | null;
  sets: GrammarSet[];
  /** paradigm id → ISO time of the last shown / done / skipped */
  practiced: Record<string, string>;
};

/**
 * After how many cards (of the day's size) each table appears, spread evenly:
 * 1 table in a short review, 2 from 12 cards, 3 from 24, 6 above GRAMMAR_LONG_QUEUE.
 */
export function grammarPositions(total: number): number[] {
  if (!GRAMMAR_IN_REVIEW || total < 4) return [];
  const n = total > GRAMMAR_LONG_QUEUE ? 6 : total >= 24 ? 3 : total >= 12 ? 2 : 1;
  return Array.from({ length: n }, (_, i) => Math.ceil((total * (i + 1)) / (n + 1)));
}

/** Tables that drill one thing: the columns of one paradigm, the tenses of one verb. */
export const grammarFamily = (id: string) => id.split(":").slice(0, 2).join(":");

const meetingOf = (s: GrammarSet) => Number(/^מפגש (\d+)$/.exec(s.group)?.[1] ?? 0);

/**
 * The day's tables take turns (`turn` = how many were shown today):
 * the current meeting, then the two meetings before it, then everything.
 * Within the turn: a family not shown today, then the table practised least
 * recently (never = first), then the newer meeting, then random.
 */
export function pickGrammarSet(
  cache: GrammarCache,
  excludeIds: string[] = [],
  seen: Record<string, string> = {},
  rnd: () => number = Math.random,
  turn = 0,
): GrammarSet | null {
  const pool = cache.sets.filter((s) => !excludeIds.includes(s.id) && s.slots.length >= 3);
  if (pool.length === 0) return null;
  const now = cache.current_meeting ?? 0;
  const inTurn = (s: GrammarSet) => {
    const back = now - meetingOf(s);
    return turn % 3 === 0 ? back === 0 : turn % 3 === 1 ? back === 1 || back === 2 : true;
  };
  const today = new Set(excludeIds.map(grammarFamily));
  const last = (id: string) => Math.max(Date.parse(cache.practiced[id] ?? "") || 0, Date.parse(seen[id] ?? "") || 0);
  return pool
    .map((s) => ({ s, k: [today.has(grammarFamily(s.id)) ? 1 : 0, inTurn(s) ? 0 : 1, last(s.id), -meetingOf(s), rnd()] }))
    .sort((a, b) => a.k.reduce((r, x, i) => r || x - b.k[i], 0))[0].s;
}
