/**
 * Applies pending migrations in supabase/migrations/ to the Neon database.
 * Each file runs in one transaction together with its tracking row, so a file is
 * either fully applied or not at all.
 *
 * After a table or column changed, refresh the schema cache of Neon's Data API, or
 * the app does not see it (docs/neon.md).
 *
 * Requires in .env.local: NEON_DATABASE_URL_UNPOOLED
 */
import { readdir, readFile } from "fs/promises";
import { join } from "path";
import { config } from "dotenv";
import { Client } from "pg";
import { neonUrl } from "./neon-url";

config({ path: ".env.local", quiet: true });

// What Supabase has built in and the older migrations expect to find. On a new project
// enable the Data API first: it creates `authenticated` itself, and stops if it is there.
const PRELUDE = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text not null, public boolean default false);
create table if not exists _schema_migrations (filename text primary key, applied_at timestamptz default now());
grant usage on schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
`;

async function main() {
  const db = new Client({ connectionString: neonUrl() });
  await db.connect();
  try {
    await db.query(PRELUDE);
    const { rows } = await db.query<{ filename: string }>("select filename from _schema_migrations");
    const applied = new Set(rows.map((r) => r.filename));
    const dir = join(process.cwd(), "supabase/migrations");
    const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
    const pending = files.filter((f) => !applied.has(f));
    for (const file of pending) {
      const sql = await readFile(join(dir, file), "utf8");
      await db.query("begin");
      try {
        await db.query(sql);
        await db.query("insert into _schema_migrations (filename) values ($1)", [file]);
        await db.query("commit");
        console.log(`  apply ${file}`);
      } catch (err) {
        await db.query("rollback");
        throw new Error(`${file}: ${(err as Error).message}`);
      }
    }
    console.log(pending.length === 0 ? "✓ already up to date" : `✓ applied ${pending.length} migration(s). Now refresh the Data API schema cache (docs/neon.md)`);
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
