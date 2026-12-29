@AGENTS.md

# Claude Code only

Rules for one area load by themselves from `.claude/rules/` when you open a matching file.

## Session start
1. Read `docs/STATE.md`. Do not read `docs/done-log.md`; search it when you need history.
2. Open notes: `npx tsx scripts/list-open-notes.ts | grep '^\[open\]' | cut -c1-160` (without the filter it prints closed notes too). Reports from inside the app: `npx tsx scripts/reports.ts` (screenshots go to `.reports/`; after a fix: `--done ID`).
3. Do what Ariel asked. Tell Ariel in one line about an open report or note that is urgent.

## Tokens
Ariel's Claude quota is small. Read parts of files, look at few images at low scale, and do not start subagents unless Ariel asks.

## Before you say "done"
- A change to inbox import, review or recordings: run `npx playwright test` in full. Never skip or comment out a test. Fixture: `tests/fixtures/wa-test.zip` (made by `npx tsx scripts/gen-wa-fixture.ts`).
- A visible change: look at a screenshot.
- A new feature or a fix: add its test in the same commit.
