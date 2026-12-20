# תרגיל דקדוק בתוך החזרה היומית

Spec for the executor (Sonnet). Written 2026-12-01 by Opus. Ariel's ask, 1.12: "אני רוצה שיהיה תרגול 1-2 (טבלה אחת) בכל נגלה של חזרה יומית כדי להכניס את התרגול של הדקדוק", and "ותכניס את התרגול בסוף פרק 9 10 11".

## Update 2026-12-19: about three times as many

Ariel's ask, 19.12: "נעלה את תדירות התרגולי דקדוק בחזרה יומית בפי 3 … שיהיה תרגולים שמישים, נגיד עתיד של רח או עם בעמל". This replaces the "1–2 tables" rule and the "which table" rule of Part B.

- **How many:** 1 table from 4 cards, 2 from 12, 3 from 24, 6 above 60. They are spread evenly, and never closer than 4 cards.
- **Which:** the day's tables take turns: the current meeting, the two meetings before it, then everything. Two tables of one paradigm or one verb don't come on the same day while there is another choice. Within a turn, the table practised least recently comes first.
- **New usable tables** (meeting 13): `רַח` + future (also negative, also `רַאיֵח`), `עַם` + present, `עַמַּאל` + present, collective nouns. Source: `scripts/data/paradigms-12-13.ts`.
- Code: `lib/grammar-in-review.ts`. Test: `tests/unit/grammar-in-review.test.ts`.

## Part A: the meeting 11 book practice into the inflection drill

Meetings 9 and 10 are already in (`scripts/insert-homework-grids-9-10.ts`, data `scripts/data/homework-9-10-grids.ts`, translation sentences in `homework-9-10.ts`). Meeting 11 is not.

1. Find the meeting 11 chapter in the book images: `/Users/arismac/Sync/win_mac_sync/CUNI/CUNI/ARAVIT/המדרשה_ספר_מחולק_לתמונות/` (N.png). Meeting 10 ended at p. 168 and its answers were pp. 320–323, so meeting 11 starts after p. 168 and its answers come after p. 323. Check the image-number to page-number offset on one page first.
2. Read every page with the skill `reading-nikud-from-images` (zoomed lines, two passes, lint). Update the skill's Lessons at the end.
3. Add the conjugation tables as paradigms (`hw11_*`) in the same shape as `hw9_*` / `hw10_*`, and the translation sentences as `book_translation_p<page>` for `/translate`. Answers come from the book's answer pages, not from a model.
4. Topic: future + object, imperative and negative imperative (the slides of meeting 11: "עתיד + מושא, ציווי ושלילת ציווי").
5. The lesson "מפגש 11" (source book, meeting 11) already exists (55 cards from the class, `scripts/insert-meeting-11-class.ts`). Put the book's vocabulary there too, skipping duplicates by Arabic.

## Part B: one grammar table inside each daily review

- **Where:** in the daily review (`mobile/src/App.tsx`, embedded in `app/review/page.tsx`), once the session has passed about half of its cards, show one interstitial card **"תרגיל דקדוק"** holding one table from `/api/inflection-drill`. When the daily queue is longer than 60 cards, show a second one near the end. That is 1–2 tables per daily review.
- **Which table:** the current meeting's group first (`lib/current-meeting.ts`); then the table practised least recently (from `learning_events`, below), random tie-break. Rotate through meetings 9, 10, 11 and the earlier ones.
- **The table UI:** reuse the inflection drill's table component as is (say the form, reveal, ידעתי / לא ידעתי, or whatever the drill already does). Do not write a second drill.
- **"דלג"** skips the table. Skipping is fine and is logged.
- **Offline:** the review is offline-first. Fetch the table together with the queue when online and cache it with the queue. When there is no cached table, show nothing.
- **FSRS:** the table writes nothing to `card_srs`, `review_log` or `cards`. The review's own cards and counters are untouched. Log to `learning_events` only: add `grammar_table_shown` (meta `{ paradigm, position }`), `grammar_table_done` (meta `{ paradigm, right, total }`) and `grammar_table_skipped` to the `EVENTS` whitelist of `/api/learning-events`.
- **Off switch:** a constant `GRAMMAR_IN_REVIEW = true` in one place, so it can be turned off fast.

## Tests

- `tests/e2e/grammar-in-review.spec.ts`: mock the queue with 6 cards and `/api/inflection-drill` with one small table; after card 3 the table appears; finishing it continues the review; "דלג" also continues.
- Add a case to `tests/e2e/reversibility.spec.ts`: a review with the table leaves `card_srs` and `review_log` as the review alone would.
- Full `npx playwright test` under Node 24. `inflection-drill.spec.ts` "a correct placement sticks" was already failing before this work; say if it still fails, don't hide it.

## Done when

Part A's tables and sentences are in the drill and on `/translate`; the table shows inside the daily review on the site (and the iPhone app loads the same code); events land; tests pass; `docs/STATE.md` has a Done line. Commit, don't push.
