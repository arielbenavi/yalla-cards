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

**chatifai invents things — corroborate before applying.** Four fabrications
caught in one session: `לַוְזִין`/`לַקְטַה` (uncorroborated), `עַ-בַּלַאש` (glossed
"meanwhile", means *for free*), `מוחד` (not a word, in both columns), `מַיַّאתִי`
(not a real inflection). When a replacement cannot be corroborated, **delete the
phrase rather than substitute** — a shorter correct sentence beats a longer
invented one.

**Never paste chatifai's "polished version".** It marks lines תקין and then drops
shaddas from them. It once wrote `וַקֵע` for `וַקֵّע` on a line it called "תקין
מאוד" — turning *sign here* into *fall here*. Take the per-line verdicts only.
Its summary counts are unreliable too; it reported ض in ض-free lines three times.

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

### The course outranks chatifai — argue for the lesson first

**Ariel's teacher is a person in a room; chatifai is a chatbot.** When Ariel
brings notes from a מפגש בעל פה and they contradict chatifai, the default is
**the way it was said in the lesson**, not chatifai's correction.

The procedure, in order:

1. Take the lesson form as the proposal, not as a question.
2. Put it to chatifai *as the form to confirm* — "in the lesson they said X, is
   that right / can you confirm X" — not "what is the correct form?". Asked
   openly it will volunteer a different vocalisation and then defend it.
3. If chatifai agrees, or offers only a small difference (a vowel, a dagesh, a
   tā marbūṭa), **keep the lesson form** and record what chatifai said in the
   note field.
4. Only if the two are **drastically** different — a different word, a different
   root, a meaning that does not match — go with chatifai, and say so explicitly
   in the report.

**Sharpened 2026-08-11 — for lesson material, do not ask chatifai to rule at
all.** Ariel: *"לא לבקש מ-chatifai תרגום או אישור על מה שאני מביא משיעורים בעל
פה ופיזי, אלא לבקש רק ניקוד ותעתיק, להתעקש על המילה."* Step 2 above is now the
whole interaction: chatifai supplies the pointing and the Arabic script for the
word Ariel gave, nothing else. If it answers about a different word, send it back
until it answers about the right one. See `.claude/agents/chatifai.md`.

Mark these cards `course_verified = true`. That column is what a lesson form is
worth: it says a teacher said this out loud, which is stronger evidence about
spoken Palestinian than a chatbot's preference. `chatifai_verified` stays
independent — a card can be both, either, or neither, and the two columns
disagreeing is information, not a defect to reconcile.

**Never quietly "fix" a lesson form to match chatifai.** If you change one, the
change and its reason belong in the message to Ariel, not just in the notes
field.

This rule is narrower than it sounds: it applies to forms Ariel heard in class.
For words with no lesson provenance — book vocabulary, song lyrics, dialogue
audits — chatifai remains the authority, and everything below still holds.

**chatifai is the authority on Arabic that has no lesson provenance — including
when two cards look like duplicates.** On 2026-08-03 I judged `مناح` a
misspelling of `منيح` and deleted the card. It is the **plural**, and the two are not interchangeable. Deciding
which of two spellings is "wrong" is an Arabic ruling, and merging duplicates is
where that decision hides in what looks like a data-cleanup task. Ask first,
every time. Three other calls I made the same day happened to be right — that is
not the point, because I could not know which was which.

Corollary: when two cards share a transliteration and differ only in Arabic,
suspect an inflected form before suspecting an error.

**Take chatifai's output as characters, not as a reading of it.** Its replies are
read from the DOM (`read_page` / `get_page_text`) — the agent has no screenshot
tool and nothing is ever OCR'd. Paste what it printed. The one adjustment that is
permitted is codepoint identity: its Hebrew transliteration often carries Arabic
shadda U+0651 where Hebrew dagesh U+05BC belongs. `apply-dialogue-fixes.ts` maps
those automatically — same mark, right codepoint, no change to its wording.

**Never invent, correct, or "fix"** vocalisation from general Arabic knowledge,
and never substitute another model.
Doubtful cells go in a `flags` field with `chatifai_verified = false` until
chatifai rules on them. Composing a scenario or picking which words to ask about
is fine — inventing the Arabic is not. Use the `chatifai` agent.

If chatifai is not logged in, **stop and ask Ariel to log in.** Do not run the
email-verification-code flow in the agent file.

**The chatifai agent has no Bash tool** — only the Chrome tools. Never send it a
script to run or tell it to query the database; it cannot, and the round trip is
wasted. Dump the rows yourself and paste the actual text into the message. Give
it both the transliteration and the Arabic when both need checking, and ask about
transliteration as its own explicit question — left implicit, chatifai answers
only about naturalness and silently alters vocalisation without flagging it.

It also tends to mark a line תקין and then quietly rewrite it in its "polished"
version. Ask for the per-line verdict and the rewrite, and diff them.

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
- **Data in the DB is not necessarily chatifai's.** `paradigms` has no
  verification column, and its dialogues transliterate ض inconsistently while the
  cards table is uniform. Check provenance before putting content in front of the
  learner.

## 6. Writing to the database

Every content script takes a dry run first and `--apply` to write, validates
before touching anything, and prints what it will do. `scripts/write-verb-paradigms.ts`
is the template. Validate that Arabic columns contain no Hebrew characters — that
check has caught corrupted chatifai output three times.

Deletions: check for `review_log` history first and refuse if any exists. Record
what was written so it can be reverted.

Scripts need this client config (Node 20 + supabase-js), and `SUPABASE_URL`, not
`NEXT_PUBLIC_`:

```ts
createClient(url, key, { auth: { persistSession: false }, realtime: { transport: class {} as any } })
```

## 7. Reporting back

Lead with what changed for him and what he has to do himself. Name notes by id.
Say plainly when something is unverified or when you were wrong — he acts on this,
so a hedged claim is worse than no claim. Answer in Hebrew.
