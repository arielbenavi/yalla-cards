/**
 * One grammar table inside each daily review (docs/grammar-in-review.md).
 * Off switch: set GRAMMAR_IN_REVIEW to false. Nothing here touches FSRS.
 */
export const GRAMMAR_IN_REVIEW = true;

/** A daily queue longer than this gets a second table near the end. */
export const GRAMMAR_LONG_QUEUE = 60;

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
 * After how many cards (of the session's start size) a table appears:
 * about the middle, and a second one three cards before the end of a long queue.
 */
export function grammarPositions(total: number): number[] {
  if (!GRAMMAR_IN_REVIEW || total < 4) return [];
  const mid = Math.ceil(total / 2);
  return total > GRAMMAR_LONG_QUEUE ? [mid, total - 3] : [mid];
}

/**
 * The current meeting's tables come first, then the table practised least
 * recently (never = first), random among equals. That rotates through
 * meetings 9, 10, 11 and the earlier ones.
 */
export function pickGrammarSet(
  cache: GrammarCache,
  excludeIds: string[] = [],
  seen: Record<string, string> = {},
  rnd: () => number = Math.random,
): GrammarSet | null {
  const pool = cache.sets.filter((s) => !excludeIds.includes(s.id) && s.slots.length >= 3);
  if (pool.length === 0) return null;
  const last = (id: string) => Math.max(Date.parse(cache.practiced[id] ?? "") || 0, Date.parse(seen[id] ?? "") || 0);
  const mine = (s: GrammarSet) => (s.group === `מפגש ${cache.current_meeting}` ? 0 : 1);
  return [...pool]
    .map((s) => ({ s, k: [last(s.id), mine(s), rnd()] as const }))
    .sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2])[0].s;
}
