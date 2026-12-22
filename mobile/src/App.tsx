import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Rating, type Grade } from "ts-fsrs";
import { App as CapApp } from "@capacitor/app";
import { strings } from "@/lib/strings";
import { dailyQueue, laterToday, skippedLast, type DeckCard, type ReviewEvent } from "@/lib/daily-queue";
import { buildExampleIndex, exampleFor } from "@/lib/deck-examples";
import { FIX_ROUND_MAX } from "@/lib/focused-practice";
import { pickForm } from "@/lib/card-form";
import { FORMS_ROUND_SIZE } from "@/lib/forms-round";
import { buildWordIndex, lookupWord, type SentenceWord } from "@/lib/word-lookup";
import { TappableWords, WordSheet } from "./WordTap";
import * as store from "./store";
import { PAIRS } from "@/components/PronunciationGuide";
import { navGroups, primaryNav } from "@/lib/nav";
import { TabIcon } from "@/lib/nav-icons";
import InflectionBoard from "@/components/InflectionBoard";
import ReportButton from "@/components/ReportButton";
import { GRAMMAR_IN_REVIEW, GRAMMAR_MIN_GAP, grammarPositions, pickGrammarSet, type GrammarCache, type GrammarSet } from "@/lib/grammar-in-review";

// The cards skipped in today's daily review, so leaving the page and coming back keeps them last
const SKIPPED_KEY = "review-skipped";
function readSkipped(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SKIPPED_KEY) ?? "null");
    return v?.day === new Date().toDateString() && Array.isArray(v.ids) ? v.ids : [];
  } catch {
    return [];
  }
}
function writeSkipped(ids: string[]) {
  try {
    localStorage.setItem(SKIPPED_KEY, JSON.stringify({ day: new Date().toDateString(), ids }));
  } catch {}
}

// The prompt hint: the first letter or two of the answer
function buildHint(word: string): string {
  const NIKUD = /[֑-ׇ]/;
  const baseLetters = [...word].filter((c) => !NIKUD.test(c)).length;
  const take = baseLetters <= 4 ? 1 : 2;
  let count = 0;
  let i = 0;
  while (i < word.length && count < take) {
    if (!NIKUD.test(word[i])) count++;
    i++;
  }
  while (i < word.length && NIKUD.test(word[i])) i++;
  return word.slice(0, i) + "…";
}

function timeAgo(iso: string | null): string {
  if (!iso) return "עוד לא";
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "עכשיו";
  if (min < 60) return `לפני ${min} דק׳`;
  const h = Math.round(min / 60);
  if (h < 24) return `לפני ${h} שע׳`;
  return new Date(iso).toLocaleDateString("he-IL");
}

type SyncState = "idle" | "syncing" | "offline";

export type ReviewMode = { kind: "daily" } | { kind: "all" } | { kind: "selected"; ids: string[] };

/**
 * The one daily review (docs/one-app.md, stage 4). It runs in three places:
 * the website's /review (`embedded`, inside the site's NavBar), the site's
 * offline page /app/ and the copy bundled in the iPhone app (standalone, with
 * the home screen and the same bottom tabs). The deck lives on the device and
 * grades sync through /api/mobile/*, so it works the same with or without a
 * network, and /review and /app/ share one deck (same origin, same storage).
 */
export default function App({
  embedded = false,
  mode = { kind: "daily" },
  adminSlot,
}: {
  embedded?: boolean;
  /** "all" and "selected" come from /browse; the daily queue is the default. */
  mode?: ReviewMode;
  /** Admin tools under the answer (the site passes the clip-range editor). */
  adminSlot?: (card: DeckCard, afterSave: () => void) => ReactNode;
} = {}) {
  const [snap, setSnap] = useState<store.Snapshot | null>(null);
  const [screen, setScreen] = useState<"home" | "review">(embedded ? "review" : "home");
  // all/selected: cards graded in this session leave the list (the daily
  // queue drops them by itself, through their new due date)
  const [gradedNow, setGradedNow] = useState<Set<string>>(() => new Set());
  const [selectedOrder] = useState(() => (mode.kind === "selected" ? shuffle(mode.ids) : []));
  const [syncState, setSyncState] = useState<SyncState>("idle");
  const [lastError, setLastError] = useState<string | null>(null);
  const [tick, setTick] = useState(0); // re-evaluates "due ≤ now" as time passes

  const refresh = useCallback(() => setSnap(store.snapshot()), []);

  const runSync = useCallback(async () => {
    setSyncState("syncing");
    const r = await store.sync();
    setSyncState(r.ok ? "idle" : "offline");
    setLastError(r.ok ? null : r.error ?? null);
    refresh();
  }, [refresh]);

  useEffect(() => {
    store.load().then(() => {
      refresh();
      runSync();
    });
    const onOnline = () => runSync();
    window.addEventListener("online", onOnline);
    const sub = CapApp.addListener("appStateChange", ({ isActive }) => {
      if (isActive) {
        setTick((t) => t + 1);
        runSync();
      }
    });
    const timer = setInterval(() => setTick((t) => t + 1), 30000);
    const off = store.onAudio(refresh);
    return () => {
      window.removeEventListener("online", onOnline);
      sub.then((s) => s.remove());
      clearInterval(timer);
      off();
    };
  }, [refresh, runSync]);

  const queue = useMemo(() => {
    if (!snap) return [];
    if (mode.kind === "daily") return dailyQueue(snap.cards, snap.reviews);
    // Easy today stays out in every mode (CLAUDE.md)
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const easyToday = new Set(
      snap.reviews.filter((r) => r.rating === Rating.Easy && new Date(r.reviewed_at) >= startOfDay).map((r) => r.card_srs_id)
    );
    const open = (c: DeckCard) => !easyToday.has(c.card_srs_id) && !gradedNow.has(c.card_srs_id);
    if (mode.kind === "all")
      return snap.cards.filter(open).sort((a, b) => new Date(a.srs.due).getTime() - new Date(b.srs.due).getTime());
    const byId = new Map(snap.cards.map((c) => [c.card_srs_id, c]));
    return selectedOrder.map((id) => byId.get(id)).filter((c): c is DeckCard => !!c && open(c));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap, tick, gradedNow]);

  const exit = () => (embedded ? (location.href = "/review") : setScreen("home"));

  let body: ReactNode;
  if (!snap || (embedded && !snap.hasDeck))
    body = (
      <div className="center muted">
        {snap && syncState === "offline" ? "צריך חיבור לאינטרנט פעם אחת כדי להוריד את הכרטיסים" : strings.common.loading}
      </div>
    );
  else if (screen === "review")
    body = (
      <Review
        queue={queue}
        cards={snap.cards}
        reviews={snap.reviews}
        mode={mode}
        embedded={embedded}
        adminSlot={adminSlot && ((card) => adminSlot(card, () => void runSync()))}
        onGrade={async (card, rating) => {
          const at = await store.grade(card, rating);
          if (mode.kind !== "daily") setGradedNow((g) => new Set(g).add(card.card_srs_id));
          refresh();
          void runSync();
          return at;
        }}
        onRegrade={async (before, at, rating) => {
          await store.regrade(before, at, rating);
          refresh();
          void runSync();
        }}
        onExit={exit}
      />
    );
  else body = (
    <Home
      snap={snap}
      queueSize={queue.length}
      syncState={syncState}
      lastError={lastError}
      onStart={() => setScreen("review")}
      onSync={runSync}
    />
  );

  return (
    <div className={embedded ? "yc embedded" : "yc"}>
      {body}
      {!embedded && <TabBar onReview={() => setScreen("home")} />}
      {!embedded && <ReportButton />}
    </div>
  );
}

function shuffle<T>(list: T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── home ─────────────────────────────────────────────────────────────────────

function Home({
  snap,
  queueSize,
  syncState,
  lastError,
  onStart,
  onSync,
}: {
  snap: store.Snapshot;
  queueSize: number;
  syncState: SyncState;
  lastError: string | null;
  onStart: () => void;
  onSync: () => void;
}) {
  return (
    <div className="page">
      <header className="brand">
        <TileStar className="brand-star" />
        <h1>יאללה</h1>
        <p className="muted">ערבית מדוברת — חזרה יומית</p>
      </header>

      {!snap.hasDeck ? (
        <div className="tile stack">
          <p className="big">צריך חיבור לאינטרנט פעם אחת</p>
          <p className="muted">כדי להוריד את הכרטיסים לטלפון. אחרי זה התרגול עובד גם בלי רשת.</p>
          <button className="btn primary" onClick={onSync} disabled={syncState === "syncing"}>
            {syncState === "syncing" ? "מוריד…" : "הורד כרטיסים"}
          </button>
          {lastError && <p className="error">אין חיבור לשרת ({lastError})</p>}
        </div>
      ) : (
        <>
          <div className="tile stack">
            <p className="muted">{strings.review.title}</p>
            <p className="count">
              <bdi>{queueSize}</bdi>
            </p>
            <p className="muted">{queueSize === 0 ? "אין כרטיסים לחזרה כרגע" : "כרטיסים מחכים לך"}</p>
            <button className="btn primary" onClick={onStart} disabled={queueSize === 0}>
              התחל תרגול
            </button>
          </div>

          <div className="status">
            <span className={`dot ${syncState}`} />
            <span>
              {syncState === "syncing"
                ? "מסנכרן…"
                : syncState === "offline"
                ? "אין חיבור — עובד אופליין"
                : `מסונכרן ${timeAgo(snap.syncedAt)}`}
            </span>
            {snap.pending.length > 0 && (
              <span className="badge">
                <bdi>{snap.pending.length}</bdi> ממתינים לשליחה
              </span>
            )}
            <button className="link" onClick={onSync} disabled={syncState === "syncing"}>
              סנכרן
            </button>
          </div>
          <p className="muted small">
            <bdi>{snap.cards.length}</bdi> כרטיסים שמורים
            {/* On the website the clips live in the service worker's cache, not counted here */}
            {store.native && (
              <>
                {" "}· <bdi>{store.audioCount()}</bdi> הקלטות
              </>
            )}
          </p>
        </>
      )}

    </div>
  );
}

// The offline review: what the site's service worker shows with no network
// (/app/), and the iPhone app's fallback before that worker exists (errorPath).
// Same bottom bar as the site (lib/nav.ts, lib/nav-icons.tsx, NavBar's sizes),
// so going offline doesn't look like another app. Its other tabs open the site,
// which comes back here while there is still no network.
function TabBar({ onReview }: { onReview: () => void }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const open = (href: string) => {
    location.href = `${store.API_BASE}${href}`;
  };
  return (
    <>
      {moreOpen && (
        <div className="sheet" role="dialog" aria-label="עוד">
          <button className="sheet-backdrop" aria-label="סגור" onClick={() => setMoreOpen(false)} />
          <div className="sheet-body">
            {navGroups.map((g) => (
              <section key={g.title}>
                <p className="muted group-title">{g.title}</p>
                <div className="menu-grid">
                  {g.links.map((l) => (
                    <button key={l.href} className="menu-item" onClick={() => open(l.href)}>
                      {l.label}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
      <nav className="tabbar">
        {primaryNav.map((l) => (
          <button
            key={l.href}
            className={l.href === "/review" ? "active" : ""}
            onClick={() => (l.href === "/review" ? (setMoreOpen(false), onReview()) : open(l.href))}
          >
            <TabIcon href={l.href} />
            {l.label}
          </button>
        ))}
        <button className={moreOpen ? "active" : ""} onClick={() => setMoreOpen((o) => !o)}>
          <TabIcon href="more" />
          עוד
        </button>
      </nav>
    </>
  );
}

// ── review ───────────────────────────────────────────────────────────────────

function Review({
  queue: dueQueue,
  cards,
  reviews,
  mode,
  embedded,
  adminSlot,
  onGrade,
  onRegrade,
  onExit,
}: {
  queue: DeckCard[];
  cards: DeckCard[];
  reviews: ReviewEvent[];
  mode: ReviewMode;
  embedded: boolean;
  adminSlot?: (card: DeckCard) => ReactNode;
  onGrade: (card: DeckCard, rating: Grade) => Promise<string>;
  onRegrade: (before: DeckCard, reviewedAt: string, rating: Grade) => Promise<void>;
  onExit: () => void;
}) {
  // The card on screen is the head of the queue, which is recomputed after every grade.
  // Ariel, 21.12: a skipped card goes to the end of the queue. It used to come straight
  // back after the next grade. Only the order on this device changes, never FSRS.
  const [skipped, setSkippedState] = useState<string[]>(() => (mode.kind === "daily" ? readSkipped() : []));
  const setSkipped = (ids: string[]) => {
    setSkippedState(ids);
    if (mode.kind === "daily") writeSkipped(ids);
  };
  // ← on a skipped card brings it back to the front
  const [front, setFront] = useState<string | null>(null);
  const queue = useMemo(() => skippedLast(dueQueue, skipped, front), [dueQueue, skipped, front]);
  const [revealedNow, setRevealed] = useState(false);
  // The cards left behind, oldest first. A graded card has left the queue, so ←
  // walks this trail and shows it with its rating, which can be changed there (regrade).
  // A graded entry keeps the card as it was before the grade and the grade's time, so ← can fix it.
  const [trail, setTrail] = useState<{ card: DeckCard; rating: Grade | null; at?: string }[]>([]);
  const [peek, setPeek] = useState<number | null>(null);
  const [hintUsed, setHintUsed] = useState(false);
  const [dirFlipped, setDirFlipped] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [grading, setGrading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [tappedWord, setTappedWord] = useState<SentenceWord | null>(null);
  const [requestedWords, setRequestedWords] = useState<Set<string>>(() => new Set());
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const peeked = peek === null ? null : trail[peek] ?? null;
  const current = peeked ? peeked.card : queue[0];
  const revealed = revealedNow || !!peeked;
  // A known word shows as masculine, feminine or plural at random; the grade stays the card's own
  const form = current ? pickForm(current) : null;
  const varied = !!form && form.kind !== "base";

  const exampleIndex = useMemo(() => buildExampleIndex(cards), [cards.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const wordIndex = useMemo(() => buildWordIndex(cards), [cards.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const example = current ? exampleFor(current, exampleIndex, Math.floor(Date.now() / 86_400_000)) : null;
  const exampleId = revealed && !peeked && current && example ? current.card_id : null;
  useEffect(() => {
    if (exampleId) logEvent("example_shown", exampleId);
  }, [exampleId]);

  // One action after the daily review (the plan's lesson from Speak's six-screen chain):
  // what got שוב today, once more, outside FSRS.
  const fixIds = useMemo(() => (current || mode.kind !== "daily" ? [] : fixRoundIds(reviews)), [current, mode.kind, reviews]);
  const fixOffered = fixIds.length > 0;
  // Then the forms round (docs/forms-round.md), once a day. The page picks the words.
  const formsOffered = !current && mode.kind === "daily" && !formsRoundDone();
  // After the daily review, the one thing that has waited longest. Only with a network.
  const [nextPractice, setNextPractice] = useState<{ label: string; href: string } | null>(null);
  const reviewDone = !current;
  useEffect(() => {
    if (!reviewDone || store.native) return;
    fetch("/api/practice-status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setNextPractice(d?.next ?? null))
      .catch(() => {});
  }, [reviewDone]);

  useEffect(() => {
    if (fixOffered) logEvent("fix_round_offered", null, { size: fixIds.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixOffered]);

  useEffect(() => {
    if (formsOffered) logEvent("forms_round_offered", null, { size: FORMS_ROUND_SIZE });
  }, [formsOffered]);

  // Grammar tables spread through the daily review (lib/grammar-in-review.ts says how many). The tables come with the queue and are cached next to it, so it works offline; with no
  // cache nothing shows. Logs to learning_events only, never FSRS (docs/grammar-in-review.md).
  const grammarOn = GRAMMAR_IN_REVIEW && mode.kind === "daily" && !store.native;
  const [grammarCache, setGrammarCache] = useState<GrammarCache | null>(() => (grammarOn ? readGrammarCache() : null));
  const [grammarSet, setGrammarSet] = useState<GrammarSet | null>(null);
  useEffect(() => {
    if (!grammarOn) return;
    fetch(`${store.API_BASE}/api/inflection-drill`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.sets) return;
        const cache: GrammarCache = { saved_at: new Date().toISOString(), current_meeting: d.current_meeting ?? null, sets: d.sets, practiced: d.practiced ?? {} };
        try {
          localStorage.setItem(GRAMMAR_KEY, JSON.stringify(cache));
        } catch {}
        setGrammarCache(cache);
      })
      .catch(() => {});
  }, [grammarOn]);
  // Position by today's own reviews, not by this component's state: a remount (or a second
  // session the same day) must not restart the count. done + left is the day's size.
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const doneToday = new Set(reviews.filter((r) => new Date(r.reviewed_at) >= startOfToday).map((r) => r.card_srs_id)).size;
  const dayTotal = doneToday + queue.length;
  useEffect(() => {
    if (!grammarOn || !grammarCache || grammarSet || !current || peek !== null) return;
    const day = readGrammarDay();
    const at = grammarPositions(dayTotal)[day.shown];
    if (at === undefined || doneToday < at) return;
    if (day.last !== undefined && doneToday - day.last < GRAMMAR_MIN_GAP) return;
    const set = pickGrammarSet(grammarCache, day.ids, readGrammarSeen(), Math.random, day.shown);
    writeGrammarDay({ ...day, shown: day.shown + 1, last: doneToday, ids: set ? [...day.ids, set.id] : day.ids });
    if (!set) return;
    markGrammarSeen(set.id);
    logEvent("grammar_table_shown", null, { paradigm: set.id, position: doneToday });
    setGrammarSet(set);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneToday, grammarCache, grammarSet, current, peek]);

  useEffect(() => {
    setAudioUrl(null);
    if (current) store.audioSrc(current).then(setAudioUrl);
  }, [current]);

  // Ariel, 25.11: flipping a card with a recording plays it. Called inside the
  // tap/key handler itself, so iOS's WebView treats it as user-started audio.
  const reveal = () => {
    setRevealed(true);
    // The recording says the base form, so it is not played by itself for another one
    const a = varied ? null : audioRef.current;
    if (!a) return;
    a.currentTime = 0;
    a.play().catch(() => {});
  };

  const reset = () => {
    setRevealed(false);
    setHintUsed(false);
    setTappedWord(null);
  };

  async function grade(rating: Grade) {
    if (!current || grading || peeked) return;
    setGrading(true);
    const at = await onGrade(current, rating);
    if (form && varied) logEvent("card_form_graded", current.card_id, { form: form.kind, rating });
    setTrail((t) => [...t.filter((e) => e.card.card_srs_id !== current.card_srs_id), { card: current, rating, at }]);
    // Graded: if it comes back later today (שוב) it takes its normal place
    setSkipped(skipped.filter((id) => id !== current.card_srs_id));
    setFront(null);
    reset();
    setGrading(false);
  }

  // Ariel, 1.12: going back to a graded card lets him change its rating. The correction replaces
  // the old grade (same time), then the review goes back to the queue.
  async function regrade(rating: Grade) {
    if (!peeked || peeked.rating === null || !peeked.at || grading) return;
    if (rating === peeked.rating) return;
    setGrading(true);
    const entry = peeked;
    await onRegrade(entry.card, entry.at!, rating);
    setTrail((t) => t.map((e) => (e === entry ? { ...e, rating } : e)));
    reset();
    setPeek(null);
    setGrading(false);
  }

  function skip() {
    setTrail((t) => [...t.filter((e) => e.card.card_srs_id !== current.card_srs_id), { card: current, rating: null }]);
    setSkipped([...skipped.filter((id) => id !== current.card_srs_id), current.card_srs_id]);
    setFront(null);
    reset();
  }

  function back() {
    const at = (peek ?? trail.length) - 1;
    const entry = trail[at];
    if (!entry) return;
    reset();
    // A skipped card is still waiting in the queue: go back to it and grade it
    const id = entry.card.card_srs_id;
    if (entry.rating === null && queue.some((c) => c.card_srs_id === id)) {
      setTrail(trail.slice(0, at));
      setSkipped(skipped.filter((s) => s !== id));
      setFront(id);
      setPeek(null);
    } else {
      setPeek(at);
    }
  }

  function forward() {
    reset();
    setPeek(peek !== null && peek + 1 < trail.length ? peek + 1 : null);
  }

  // On a computer: space shows the answer, 1–4 grade (1–2 only after the hint)
  const gradeRef = useRef(grade);
  gradeRef.current = grade;
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!current || grammarSet || (e.target as HTMLElement)?.closest("input, textarea")) return;
      if (tappedWord) {
        if (e.key === "Escape") setTappedWord(null);
        return;
      }
      if (e.key === " " && !revealed) {
        e.preventDefault();
        reveal();
        return;
      }
      if (!revealed) return;
      const keys: Record<string, Grade> = hintUsed
        ? { "1": Rating.Again, "2": Rating.Hard }
        : { "1": Rating.Again, "2": Rating.Hard, "3": Rating.Good, "4": Rating.Easy };
      if (keys[e.key]) void gradeRef.current(keys[e.key]);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, revealed, hintUsed, tappedWord, grammarSet]);

  if (!current) {
    const later = laterToday(cards).length;
    return (
      <div className="page center">
        <TileStar className="done-star star-in" />
        <h1>{strings.review.doneTitle}</h1>
        <p className="muted">
          {later > 0 ? `עוד ${later} כרטיסים יחזרו בהמשך היום` : strings.review.doneSubtitle}
        </p>
        {fixOffered && (
          <button
            className="btn primary"
            onClick={() => {
              logEvent("fix_round_started", null, { size: fixIds.length });
              markFixRoundDone();
              location.href = `${store.API_BASE}/focused?ids=${fixIds.join(",")}`;
            }}
          >
            סבב תיקון: {fixIds.length} {fixIds.length === 1 ? "כרטיס" : "כרטיסים"}
          </button>
        )}
        {formsOffered && (
          <button
            className="btn side"
            onClick={() => {
              markFormsRoundDone();
              location.href = `${store.API_BASE}/forms`;
            }}
          >
            סבב צורות (בטא): {FORMS_ROUND_SIZE} מילים
          </button>
        )}
        {trail.length > 0 && (
          <button className="btn" onClick={back}>
            לכרטיס הקודם
          </button>
        )}
        {nextPractice && (
          <button
            className={fixOffered ? "btn" : "btn primary"}
            data-testid="next-practice"
            onClick={() => {
              logEvent("next_practice_started", null, { href: nextPractice.href });
              location.href = `${store.API_BASE}${nextPractice.href}`;
            }}
          >
            עכשיו: {nextPractice.label}
          </button>
        )}
        <button className={fixOffered || nextPractice ? "btn" : "btn primary"} onClick={onExit}>
          {embedded ? "חזרה להיום" : "חזרה"}
        </button>
      </div>
    );
  }

  if (grammarSet && current) {
    const finish = (event: "grammar_table_done" | "grammar_table_skipped", meta: Record<string, unknown>) => {
      logEvent(event, null, { paradigm: grammarSet.id, ...meta });
      setGrammarSet(null);
    };
    return (
      <div className="review" data-testid="grammar-in-review">
        <div className="topbar">
          <span className="muted">תרגיל דקדוק</span>
          <button className="link" data-testid="grammar-skip" onClick={() => finish("grammar_table_skipped", {})}>
            דלג
          </button>
        </div>
        <div style={{ padding: "0 16px 24px", overflowY: "auto" }}>
          <InflectionBoard key={grammarSet.id} set={grammarSet} onSolved={(m) => logEvent("grammar_table_done", null, { paradigm: grammarSet.id, right: Math.max(0, grammarSet.slots.length - m), total: grammarSet.slots.length })}>
            {({ solved }) =>
              solved && (
                <button className="btn primary" data-testid="grammar-continue" onClick={() => setGrammarSet(null)}>
                  המשך לחזרה
                </button>
              )
            }
          </InflectionBoard>
          <p className="muted" style={{ textAlign: "center", fontSize: 11 }}>תרגול בלבד — לא משנה מועדי FSRS</p>
        </div>
      </div>
    );
  }

  const dir: "he_to_ar" | "ar_to_he" = dirFlipped
    ? current.direction === "he_to_ar" ? "ar_to_he" : "he_to_ar"
    : current.direction;
  const translit = (
    <TappableWords
      text={form!.translit}
      arabic={varied ? null : current.arabic_script}
      onTap={(word) => {
        logEvent("word_tapped", current.card_id, { word: word.text });
        setTappedWord(word);
      }}
    />
  );
  const play = () => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = 0;
    void a.play();
  };

  return (
    <div className="review">
      <div className="topbar">
        <button className="link close" onClick={onExit} aria-label="חזרה">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <span className="muted">
          <bdi>{queue.length}</bdi> {strings.review.remaining}
          {mode.kind === "all" && " · כל הכרטיסים"}
          {mode.kind === "selected" && " · נבחרו"}
        </span>
        <button
          className={`chip ${dirFlipped ? "on" : ""}`}
          onClick={() => {
            setDirFlipped((f) => !f);
            reset();
          }}
        >
          {dirFlipped ? "ת→ע" : "ע→ת"}
        </button>
        <button className={`chip ${guideOpen ? "on" : ""}`} onClick={() => setGuideOpen((o) => !o)}>
          הגייה
        </button>
      </div>
      {guideOpen && (
        // Same table as the website's review page (components/PronunciationGuide.tsx)
        <div className="guide" onClick={() => setGuideOpen(false)}>
          <p className="muted small">אותיות עם גרסה + גרש</p>
          <table>
            <thead>
              <tr><th>ללא גרש</th><th>עם גרש</th><th>ערבית</th><th>הגייה</th></tr>
            </thead>
            <tbody>
              {PAIRS.map((p) => (
                <tr key={p.geresh}>
                  <td className="nikud bold">{p.plain}</td>
                  <td className="nikud bold geresh">{p.geresh}</td>
                  <td className="ar">{p.arabic}</td>
                  <td className="muted">{p.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="tile card" key={current.card_srs_id} data-card-id={current.card_id}>
        {dir === "he_to_ar" ? (
          <p className="prompt nikud">{form!.hebrew}</p>
        ) : (
          // Ariel, 25.11: the transliteration, even when the card has a recording.
          // It used to be a lone speaker, with nothing to read until the flip.
          <p className="prompt nikud">{revealed ? translit : form!.translit}</p>
        )}
        {form!.label && (dir === "he_to_ar" || revealed) && (
          <p className="form-label" data-testid="card-form">{form!.label}</p>
        )}

        {revealed && (
          <div className="answer">
            {dir === "he_to_ar" ? (
              <>
                <p className="answer-main nikud">{translit}</p>
                {current.notes && <p className="muted">{current.notes}</p>}
              </>
            ) : (
              <p className="answer-main nikud">{form!.hebrew}</p>
            )}
            {varied && (
              <p className="muted nikud" data-testid="card-base">הכרטיס: {current.translit_nikud} = {current.hebrew_meaning}</p>
            )}
            {current.plural_form && current.plural_form !== "—" && (
              <p className="muted nikud" data-testid="card-plural">רבים: {current.plural_form}</p>
            )}
            {example && (
              <p className="example nikud" data-testid="deck-example">
                {example.translit_nikud}
                <span className="muted"> — {example.hebrew_meaning}</span>
              </p>
            )}
            {audioUrl && <AudioButton onClick={play} />}
            {adminSlot?.(current)}
          </div>
        )}
      </div>
      {/* Outside the card: its first and last children are what centre the content */}
      {audioUrl && <audio ref={audioRef} src={audioUrl} preload="auto" />}

      {peeked ? (
        <div className="actions">
          <p className="muted" data-testid="peek-rating">
            {peeked.rating === null
              ? "דילגת על הכרטיס הזה"
              : `דירגת: ${{
                  [Rating.Again]: strings.review.again,
                  [Rating.Hard]: strings.review.hard,
                  [Rating.Good]: strings.review.good,
                  [Rating.Easy]: strings.review.easy,
                }[peeked.rating]}${peeked.at ? " · אפשר לשנות:" : ""}`}
          </p>
          {peeked.rating !== null && peeked.at && (
            <div className="grades" data-testid="regrade">
              {([
                [Rating.Again, "again", strings.review.again],
                [Rating.Hard, "hard", strings.review.hard],
                [Rating.Good, "good", strings.review.good],
                [Rating.Easy, "easy", strings.review.easy],
              ] as [Grade, string, string][]).map(([r, cls, label]) => (
                <button
                  key={r}
                  className={`btn ${cls}${r === peeked.rating ? " chosen" : ""}`}
                  disabled={grading || r === peeked.rating}
                  aria-pressed={r === peeked.rating}
                  onClick={() => void regrade(r)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <div className="row">
            {peek! > 0 && (
              <button className="btn side" onClick={back}>
                הקודם
              </button>
            )}
            <button className="btn primary grow" onClick={() => { reset(); setPeek(null); }}>
              חזרה לתור
            </button>
            {peek! < trail.length - 1 && (
              <button className="btn side" onClick={forward}>
                הבא
              </button>
            )}
          </div>
        </div>
      ) : !revealed ? (
        <div className="actions">
          {hintUsed && dir === "he_to_ar" && (
            <p className="hint nikud">רמז: {buildHint(form!.translit.split(/\s+/)[0])}</p>
          )}
          <div className="row">
            {trail.length > 0 && (
              <button className="btn side" onClick={back}>
                הקודם
              </button>
            )}
            {!hintUsed && (
              <button className="btn side" onClick={() => setHintUsed(true)}>
                רמז
              </button>
            )}
            <button className="btn primary grow" onClick={reveal}>
              {strings.review.showAnswer}
            </button>
            {queue.length > 1 && (
              <button className="btn side" onClick={skip}>
                דלג
              </button>
            )}
          </div>
        </div>
      ) : (
        // With the hint used, only שוב/קשה — as on the web page
        <div className="actions">
          {trail.length > 0 && (
            <button className="link previous" onClick={back}>
              לכרטיס הקודם
            </button>
          )}
          <div className={`grades ${hintUsed ? "two" : ""}`}>
            <button className="btn again" disabled={grading} onClick={() => grade(Rating.Again)}>{strings.review.again}</button>
            <button className="btn hard" disabled={grading} onClick={() => grade(Rating.Hard)}>{strings.review.hard}</button>
            {!hintUsed && (
              <>
                <button className="btn good" disabled={grading} onClick={() => grade(Rating.Good)}>{strings.review.good}</button>
                <button className="btn easy" disabled={grading} onClick={() => grade(Rating.Easy)}>{strings.review.easy}</button>
              </>
            )}
          </div>
        </div>
      )}

      {tappedWord && (
        <WordSheet
          word={tappedWord}
          match={lookupWord(tappedWord, wordIndex, current.card_id)}
          requested={requestedWords.has(tappedWord.text)}
          onRequest={() => {
            setRequestedWords((r) => new Set(r).add(tappedWord.text));
            logEvent("word_requested", current.card_id, { word: tappedWord.text });
            void store.requestWord({
              word: tappedWord.text,
              arabic: tappedWord.arabic,
              card_id: current.card_id,
              sentence: current.translit_nikud,
              meaning: current.hebrew_meaning,
            });
          }}
          onClose={() => setTappedWord(null)}
        />
      )}
    </div>
  );
}

const FIX_ROUND_KEY = "fix-round-started";

function todayKey(): string {
  return new Date().toLocaleDateString("en-CA");
}

function fixRoundIds(reviews: ReviewEvent[]): string[] {
  try {
    if (localStorage.getItem(FIX_ROUND_KEY) === todayKey()) return [];
  } catch {}
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const ids = reviews
    .filter((r) => r.rating === Rating.Again && new Date(r.reviewed_at) >= startOfDay)
    .map((r) => r.card_srs_id);
  return [...new Set(ids)].slice(0, FIX_ROUND_MAX);
}

function markFixRoundDone() {
  try {
    localStorage.setItem(FIX_ROUND_KEY, todayKey());
  } catch {}
}

const FORMS_ROUND_KEY = "forms-round-started";

function formsRoundDone(): boolean {
  try {
    return localStorage.getItem(FORMS_ROUND_KEY) === todayKey();
  } catch {
    return false;
  }
}

function markFormsRoundDone() {
  try {
    localStorage.setItem(FORMS_ROUND_KEY, todayKey());
  } catch {}
}

/** Best effort: a usage log, so it's fine to lose one with no network. */
const GRAMMAR_KEY = "yc-grammar-v1";
const GRAMMAR_SEEN_KEY = "yc-grammar-seen";
function readGrammarCache(): GrammarCache | null {
  try {
    const c = JSON.parse(localStorage.getItem(GRAMMAR_KEY) ?? "null");
    return c?.sets?.length ? c : null;
  } catch {
    return null;
  }
}
function readGrammarSeen(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(GRAMMAR_SEEN_KEY) ?? "{}");
  } catch {
    return {};
  }
}
const GRAMMAR_DAY_KEY = "yc-grammar-day";
type GrammarDay = { day: string; shown: number; ids: string[]; /** cards done when the last one appeared */ last?: number };
function readGrammarDay(): GrammarDay {
  const day = new Date().toLocaleDateString("en-CA");
  try {
    const d = JSON.parse(localStorage.getItem(GRAMMAR_DAY_KEY) ?? "null");
    if (d?.day === day) return d;
  } catch {}
  return { day, shown: 0, ids: [] };
}
function writeGrammarDay(d: GrammarDay) {
  try {
    localStorage.setItem(GRAMMAR_DAY_KEY, JSON.stringify(d));
  } catch {}
}
function markGrammarSeen(id: string) {
  try {
    localStorage.setItem(GRAMMAR_SEEN_KEY, JSON.stringify({ ...readGrammarSeen(), [id]: new Date().toISOString() }));
  } catch {}
}

function logEvent(event: string, cardId: string | null, meta?: Record<string, unknown>) {
  if (store.native) return;
  fetch("/api/learning-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, card_id: cardId, meta }),
  }).catch(() => {});
}

function AudioButton({ onClick, large = false }: { onClick: () => void; large?: boolean }) {
  return (
    <button className={`audio ${large ? "large" : ""}`} onClick={onClick} aria-label={strings.review.playAudio}>
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M3 9v6h4l5 5V4L7 9H3z" />
        <path d="M16.5 12a4.5 4.5 0 0 0-2.5-4.03v8.06A4.5 4.5 0 0 0 16.5 12z" />
        <path d="M14 4.35v2.1a7 7 0 0 1 0 11.1v2.1a9 9 0 0 0 0-15.3z" />
      </svg>
    </button>
  );
}

/** Eight-point star, as on the Old City tiles (same as the web app). */
function TileStar({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12 2l2.6 4.2L19.1 4.9l-1.3 4.5L22 12l-4.2 2.6 1.3 4.5-4.5-1.3L12 22l-2.6-4.2-4.5 1.3 1.3-4.5L2 12l4.2-2.6-1.3-4.5 4.5 1.3z" />
      <circle cx="12" cy="12" r="3.2" fill="#fff" />
    </svg>
  );
}
