---
paths:
  - "scripts/**/*.ts"
  - "app/api/**"
  - "lib/supabase.ts"
  - "supabase/migrations/**"
---

# Database: scripts, queries, migrations

The database is Neon. `supabase-js` talks to its Data API with the old variable names (`docs/neon.md`).

**Scripts** need Node 22 or newer, `config({ path: ".env.local" })`, `SUPABASE_URL` (not `NEXT_PUBLIC_...`), and:
```ts
createClient(url, key, { auth: { persistSession: false }, realtime: { transport: class {} as any } })
```
Print the plan first and write only with `--apply`.

**Queries**
- A plain `select()` returns at most 1000 rows. Page every table that can grow (`review_log`, `cards`).
- Spaces in LIKE patterns break PostgREST in one `.or()` string. Split the query on whitespace and chain `.or()` calls, as in `app/api/browse/route.ts`.
- `LIKE` on a uuid column gives an error. Fetch and match the prefix in JS.

**Migrations**
1. Write `supabase/migrations/00XX_name.sql`. Use the next free number.
2. Run `npx tsx scripts/migrate.ts`. Never ask Ariel to run SQL.
3. Refresh the schema cache of the Data API (`docs/neon.md`), or the app does not see the change.
4. Commit the migration together with the code that needs it.
