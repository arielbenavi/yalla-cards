# yalla-cards: start here (any AI tool or person)

A personal app for learning spoken Palestinian Arabic (Jerusalem/Jaffa) through Hebrew letters with nikud. One user and admin: Ariel. **Answer Ariel in Hebrew**, in short sentences.

Read in this order:
1. This file: rules, map, commands, how to add cards.
2. [docs/STATE.md](docs/STATE.md): what is running, what is next, open questions, ideas. Update it in the same commit as your work, and move finished items to [docs/done-log.md](docs/done-log.md).
3. The rule file of the area you touch. They apply to every tool, not only to Claude:
   - review queue: [.claude/rules/review-queue.md](.claude/rules/review-queue.md)
   - scripts, queries, migrations: [.claude/rules/database.md](.claude/rules/database.md)
   - card content: [.claude/rules/card-content.md](.claude/rules/card-content.md)

## This is NOT the Next.js you know
Next.js 16 has breaking changes: APIs, conventions and file structure may differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

## Do not
1. **Do not push without a clear yes from Ariel for this change.** A push to `main` deploys the live site. Commit locally instead.
2. **Do not write review history.** `card_srs` and `review_log` hold months of Ariel's learning. The only allowed write is the new `card_srs` row of a new card.
3. **Do not delete or change a card** before you back it up to `scripts/data/*.json`. Changes must be additive and reversible.
4. **Do not invent Arabic or nikud.** Copy it from a source (below). If no source has it, write "ניקוד משוער" in the note, or add a row to `notes`.
5. **Do not shuffle new cards.** The order of insertion is the order of the lessons.
6. **Do not print or commit secrets.** They are in `.env.local`. `SUPABASE_*` in that file points to **Neon**; the names stayed after the move ([docs/neon.md](docs/neon.md)).
7. **Do not delete** the file `public-keys/jwks.json` in the Neon bucket (the app loses its database), the old Supabase project (838 files still wait there), or recordings, without Ariel's yes.
8. **Do not pay or upgrade** anything. Free plans only. Gemini has no credits (error 402); Groq transcription is free and works.
9. **Do not ask Ariel to run SQL** or to do technical steps you can do. Decide and act. Passwords, codes and phone permissions are Ariel's.
10. **Do not suggest chatifai.** It is gone. Do not copy song lyrics from the web.
11. **Do not commit files you did not make.** `git add` by name, never `git add -A`: untracked files of unfinished work are often there.
12. **Do not put names or faces of other students** in cards or docs. Do not publish the MuFeed copy.

## Working with Ariel
- Decide and act. Ask only for a push, a payment, a deletion, a message to a person, a password or a code.
- Do a step yourself when you can. When only Ariel can do it, open the exact window or page first.
- Work in the background. Take the full Mac screen only after a yes for that job, and never during a lesson or a recording.
- The iPhone app stays an app. The website icon on the phone is only a backup.
- When Ariel says there was a lesson with Roaa (Preply), get the newest slides from the classroom canvas yourself and add what is missing as cards: preply.com → messages with Roaa → classroom → canvas, in Ariel's Chrome. Never open it during the lesson. If it stays on "Getting ready…" (it did on 26.12 and 2.1), read the slides from Ariel's screen recording in `~/Movies` instead (one frame per 15 seconds), and say so. No recording: ask Ariel for screenshots.
- An idea that Ariel mentions becomes a row in `notes` with tag `idea`, in the same turn.
- Say what failed or was not checked. Do not call a thing done before you saw it work.

## Map
| Where | What |
|---|---|
| `app/<screen>/page.tsx` | Screens: `review` (daily and general), `practice` (all games), `content`, `watch`, `translate`, `inflections`, `inbox` (import), `recordings`, `notes`, `admin` |
| `app/api/**/route.ts` | Server routes. The review queue: `app/api/review/queue/route.ts` |
| `lib/` | Shared logic: `daily-queue.ts` and `fsrs.ts` (queue), `supabase.ts` (database), `storage.ts` and `s3.ts` (files), `auth.ts` and `google-login.ts` (login), `nav.ts` (menu), `tips.ts` |
| `mobile/` | The iPhone app (Capacitor) and the offline review, which the website also serves at `/review` ([docs/one-app.md](docs/one-app.md), [docs/ios-app.md](docs/ios-app.md)) |
| `scripts/` | One-time and repeated jobs. `scripts/data/` holds the lesson contents and the backups |
| `supabase/migrations/` | Database changes, in order |
| `tests/unit`, `tests/e2e` | Tests ([docs/testing.md](docs/testing.md)) |
| `docs/lessons/` | Lesson summaries. Other docs: list at the end of this file |
| `.claude/rules/` | Rules for one area (list above) |
| `.claude/skills/` | Written procedures, useful to any tool: `reading-nikud-from-images`, `check-palestinian`, `tasks` |

**Main tables:** `lessons` → `cards` → `card_srs` → `review_log`. `paradigms` holds grammar tables and translation drills. `verb_conjugations` holds verbs. `notes` holds tasks, ideas (tag `idea`) and in-app reports.

**Code graph:** `graphify-out/` (local, not in git). Ask it before you search many files: `graphify query "how does the review queue pick cards"`. After code changes: `graphify update .` (free, no AI). It covers code only, so take facts about content from the docs.

## Commands
```bash
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 24   # Node 22 or newer
npm run dev                     # http://localhost:3000, on the real database
npx tsc --noEmit                # types, seconds
npm run test:unit               # unit tests, under a minute
npx playwright test             # browser tests, about 13 minutes, one at a time
npm run check                   # all of the above plus the build
npx tsx scripts/migrate.ts      # apply new migrations, then refresh Neon's schema cache
npx tsx scripts/reports.ts      # what Ariel reported from inside the app
```
There is one database, and it is the real one. Tests and `npm run dev` use it too. Scripts print a plan first and write only with `--apply`: keep that pattern.

## How to add cards from a lesson
1. Put the content in `scripts/data/meeting-N.ts`. Row: `[translit, arabic, hebrew, item_type, notes, plural, course_verified]`. Copy the shape of `scripts/data/meeting-14.ts`.
2. Copy `scripts/insert-meeting-14.ts` for the insert. It skips a card that is already in the deck (compared by its Arabic letters).
3. Check the characters: `python3 -I .claude/skills/reading-nikud-from-images/lint.py "…"`.
4. Check the dialect: `npx tsx scripts/check-palestinian.ts --lesson "מפגש N"`. A ✗ is often only a synonym: read the lines.
5. Run without `--apply`, read the plan, run with `--apply`, run again and see "new 0".
6. Add the data to a unit test (`tests/unit/meeting-14.test.ts`) and a line to `docs/done-log.md`.

**Sources for nikud, best first:** Ronen (the teacher) and the course book → MuFeed (`scripts/mufeed/dict.json`, local) → Madrasa and Wiktionary. The book pages are images: `/Users/arismac/Sync/win_mac_sync/CUNI/CUNI/ARAVIT/המדרשה_ספר_מחולק_לתמונות/N.png`. Read the skill `reading-nikud-from-images` first. A quick read gets about one sentence in four wrong; zoom in and read twice.

**Letters:** ض = צ', ص = צ, ظ = ט', ج = ג', خ = ח', غ = ע', ث = ת', ق = ק. Every ב has a dagesh (בּ). Doubling is a Hebrew dagesh, never an Arabic shadda. The article is in parentheses as in the book: (אל), (א)ל.

**Card fields:** `translit_nikud`, `arabic_script`, `hebrew_meaning`, `item_type`, `plural_form`, `notes`. Singular and plural are one card. New cards get `chatifai_verified = false` and one `card_srs` row with `direction = "he_to_ar"`. Where the book has no Arabic letters, the note says "הערבית באותיות ערביות היא שלנו".

## Which docs are current
- **Current:** STATE.md, testing.md, neon.md, ios-app.md, one-app.md, mufeed-backup.md, card-forms.md, grammar-in-review.md, forms-round.md, arabic-feed.md.
- **Plans not finished:** practice-daily.md, watch-plan.md, learning-plan-2026-11.md, semantic-fields.md.
- **History, do not follow as instructions:** done-log.md, `docs/history/`, every `handoff-*`, `task-inventory-*`, `research-*`, backlog-triage.md. They speak of Supabase and chatifai, which are no longer in use.
