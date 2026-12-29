---
name: tasks
description: How to work through the yalla-cards משימות (notes table) — survey all open notes together before picking one, close what you finish, and respect the project's content and safety rules. Use at session start, whenever the user asks what is open or what to work on next, and before marking anything done.
---

# Working the משימות list

Ariel should not have to repeat these. They are the standing rules.

## 1. Never look at one note in isolation

Before proposing or starting anything, pull **every** open note and group them by
the feature they touch. Notes written weeks apart routinely describe the same
screen, and several are already done but still open.

```bash
npx tsx scripts/list-open-notes.ts
```

For full bodies (the list script truncates at 80 chars), query directly — see
`scripts/get-note.ts`. Then group by feature, not by date. The last full triage
is `docs/task-inventory-2026-07-31.md`; update it rather than starting a new one.

Notes tagged "דיווח" come from the button on every screen. Read them with
`npx tsx scripts/reports.ts`: it prints the screen each one came from and saves its
screenshot to `.reports/`. Look at the screenshot before you decide what he meant.

For each note, work out three things before saying anything:

- **What already exists.** Check the DB and the code first. This repo repeatedly
  turns out to have the feature built already — 15 conversation dialogues sat in
  `paradigms` unused; the recording range editor was built and only needed
  exposing; three notes were closed by work done in earlier sessions.
- **Can it be done without asking?** If yes, do it. Don't present a menu.
- **Is a real decision needed?** Then either research it or write Ariel a
  deep-research prompt he can run — don't ask him a question he'd have to guess at.

## 2. Close what you finish

A finished note gets marked done in the same session, in the same commit as the
work. An open note that is actually done resurfaces at every session start and
wastes the first ten minutes.

```ts
// LIKE against the uuid column does not match in PostgREST.
// Fetch open notes and prefix-match in JS instead.
const { data: open } = await sb.from("notes").select("id").eq("status", "open");
const hit = (open ?? []).find((n) => n.id.startsWith(prefix));
await sb.from("notes").update({ status: "done" }).eq("id", hit.id);
```

`scripts/close-notes-fast-track.ts` is the template. Name the closed notes in the
commit message.

**Read the whole note before closing it.** They often ask for two things and only
one gets built — `c87bcd44` asked for a "תמלל הכל" button *and* for it to run on
every upload; only the button existed, and the note was nearly closed early.

## 3. Verify before you claim

Nothing is done because the code looks right.

- Touching inbox import, review, or recordings → `npx playwright test`, all green.
  This is in CLAUDE.md and it is not optional.
- **`npx next build` before pushing.** A pre-push hook runs it, and it type-checks
  more strictly than `npx tsc --noEmit` — a Supabase `upsert` over an array whose
  elements have different shapes passes `tsc` and fails the build.
- Playwright reuses a running dev server (`reuseExistingServer: true`). After
  changing an API route, restart it or the tests run against the old code — that
  cost a false failure once.
- Changed something visible → screenshot it and look. The verb paradigms loaded
  correctly and the screen still showed pure Arabic script; only a screenshot
  caught that.
- Changed data → query it back and show the before/after.

## 4. Content rules that override convenience

chatifai, the course bot, is gone. A note that says "check in chatifai" now
means: check in the book, then in MuFeed. The old procedure is in git history.

**Never invent, correct or "fix"** pointing or Arabic from general knowledge.
When no source confirms a phrase, delete the phrase or mark it "ניקוד משוער": a
shorter correct sentence is better than a longer invented one.

### Songs Ariel asks for go in. Always.

**There is no such thing as a song he names that does not get added.** His
ruling, after I made him repeat it: *"אין כזה דבר שאתה לא מכניס שיר שאני אומר
לך, מוצאים פיתרון ופשרות לכל דבר."*

The two things that stalled this before, and how they are settled:

**Lyrics.** He supplies them — pasted into the session. `lyrics_raw` is an input
to the pipeline, not something to go and fetch. Once he has supplied them they
live in *his* database, and building the study layer on top of them —
transliteration, word glosses, the `lyrics_parsed` array — is work on his own
material for his own use. Do it. Do not re-litigate it with him.

**Dialect.** Songs are not filtered for being Egyptian or Lebanese, and words
are not quietly Palestinianised to fit. Mark every divergence with the
Palestinian form beside the song's and move on: *"צריך כמה שיותר שזה ידמה
לפלסטינית אבל אם זה מילה שונה לגמרי זה מילה שונה לגמרי."*

Partial is better than absent. A song with `lyrics_raw` and vocabulary but no
line transliteration is still a song he can use; holding the whole thing back
until every field is perfect serves nobody. Ship what exists, note the gap.

### The lesson comes first

A form that Ariel heard in class wins over a dictionary. Keep it, set
`course_verified = true`, and write the other source's form in the note. Only a
drastic difference (another word, another root, another meaning) goes back to
Ariel as a question for Ronen. If you change a lesson form, say so in the
message, not only in the note.

**Two cards that look like duplicates are often not.** On 2026-08-03 `مناح` was
deleted as a misspelling of `منيح`. It is the plural. When two cards share a
transliteration and differ in Arabic, suspect an inflected form, and ask before
you merge.

**Don't generate study sentences from his vocabulary.** Standing boundary, see
the `project-yalla-cards-scope` memory.

**Drills never write to `card_srs`, `review_log`, or `cards.self_score`.** New
features may read FSRS state, never write it. Tests run against the real
database, so a test must never press a rating button — see
`tests/e2e/review-admin-range.spec.ts` for how to exercise the review screen
without grading.

## 5. Known data hazards

Check these before trusting any count:

- **Card inserts and `card_srs` inserts are separate statements.** A card with no
  `card_srs` row never appears in review, silently. 199 of 820 cards were in that
  state. Same gap for `verb_conjugations` → `conjugation_srs`. When inserting
  content, create the SRS row too, then verify.
- **Seed migrations without `ON CONFLICT` get re-applied.** `0013_seed_verbs.sql`
  ran seven times. `scripts/migrate.ts` now tracks applied migrations.
- **A plain `select()` returns at most 1000 rows.** `review_log` is well past
  that, so an unpaged read silently undercounts. It reported 0 reviews for a
  card that had 2 and nearly caused a merge to delete the reviewed side. Page
  every read of a table that can grow.
- **`LIKE` against a uuid column errors outright** — "operator does not exist:
  uuid ~~ unknown". Fetch and prefix-match in JS.
- **Duplicate cards.** The "מפגש N - ספר" import duplicated words that already
  existed as "שיעור N"; 62 pairs were merged on 2026-08-02.
  `scripts/find-duplicate-cards.ts` re-scans. When merging, the survivor is
  chosen by review history, but audio lives independently of it — copy the
  losing card's `recording_id`/`audio_start_sec`/`audio_end_sec`/`clip_path`
  onto the survivor before deleting, or a clip is lost.
- **A blank turn in a dialogue is usually the branch point, not a gap.** Every
  `simulation_*` row has exactly one turn whose `translit`/`ar`/`he` are empty
  and whose `options` hold the choices. I "repaired" one and broke the choice.
  Run `scripts/scan-dialogue-gaps.ts`. When a defect appears in *every* row
  including untouched ones, suspect the check, not the data.
- **Data in the DB is not necessarily verified.** `paradigms` has no
  verification column, and its dialogues transliterate ض inconsistently while the
  cards table is uniform. Check provenance before putting content in front of the
  learner.

## 6. Writing to the database

Every content script takes a dry run first and `--apply` to write, validates
before touching anything, and prints what it will do. `scripts/write-verb-paradigms.ts`
is the template. Validate that Arabic columns contain no Hebrew characters — that
check has caught corrupted text three times.

Deletions: check for `review_log` history first and refuse if any exists. Record
what was written so it can be reverted.

Scripts need this client config (Node 22 or newer + supabase-js), and `SUPABASE_URL`, not
`NEXT_PUBLIC_`:

```ts
createClient(url, key, { auth: { persistSession: false }, realtime: { transport: class {} as any } })
```

## 7. Reporting back

Lead with what changed for him and what he has to do himself. Name notes by id.
Say plainly when something is unverified or when you were wrong — he acts on this,
so a hedged claim is worse than no claim. Answer in Hebrew.
