@AGENTS.md

## Session start

Read `AGENTS.md` (loaded above: do-not list, map, how to add cards), then `docs/STATE.md`: current state, rules, what is next, Ariel's ideas. Update it in the same commit as any work you finish.

Then run this, address open items before anything else:
```sql
SELECT id, body, tag, created_at FROM notes WHERE status = 'open' ORDER BY created_at DESC
```

Then read what Ariel reported from inside the app (the flag button on every screen), with the screenshots it saves to `.reports/`:
```
npx tsx scripts/reports.ts              # open reports
npx tsx scripts/reports.ts --done ID    # after the fix
```

---

## Testing — mandatory for interactive flows

Every check before a push is one command, `npm run check` (types, unit, full Playwright, build; see `docs/testing.md`). The pre-push hook runs it. A new feature or bug fix adds its test there in the same commit.

Before marking any change to inbox import, review, or recordings as done:
```
npx playwright test   # all must pass; never skip/comment out
```
Fixture: `tests/fixtures/wa-test.zip`. Regenerate: `npx tsx scripts/gen-wa-fixture.ts`.

---

## FSRS review queue (`app/api/review/queue/route.ts`)

- **Daily (default):** due cards + new cards up to `newCardsPerDay` (40). Long items (≥ 4 words) are capped at `newLongShare` (25%) of the day's new cards and spread evenly among the words (`pickNew` / `spreadLong` in `lib/daily-queue.ts`, shared with the phone). Due cards are never held back. Ties in `due` break by `card_srs.id` on both sides.
- **`mode=all`:** everything, `ORDER BY due ASC`
- **`mode=selected`:** specific IDs, shuffled

**Don't randomize new cards.** `ORDER BY due ASC` = insertion order = lesson progression. This is intentional.

**Easy-today filter:** exclude `card_srs_id`s where `review_log.rating = Rating.Easy AND reviewed_at >= today`. Prevents same-day re-review of cards already called Easy (in any mode).

---

## Scripts (`scripts/*.ts`)

Node 22 or newer (24 is installed). supabase-js requires:
```ts
createClient(url, key, { auth: { persistSession: false }, realtime: { transport: class {} as any } })
```
The database is Neon since 26.12.2026; `supabase-js` talks to its Data API with the same two variables (`docs/neon.md`).
Use `SUPABASE_URL` (not `NEXT_PUBLIC_...`). Load env: `config({ path: ".env.local" })`.

---

## PostgREST `.or()` with spaces

Spaces in LIKE patterns break PostgREST when passed as one `.or()` string. Fix: split query on whitespace, chain multiple `.or()` calls. See `app/api/browse/route.ts`.

---

## Migrations

Never ask the user to run SQL manually. After creating `supabase/migrations/00XX_....sql`:
```
npx tsx scripts/migrate.ts
```
Then refresh the schema cache of Neon's Data API, or the app does not see the change (`docs/neon.md`).
Commit migration + dependent code together.
