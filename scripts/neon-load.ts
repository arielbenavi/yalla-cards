/**
 * Loads a JSON backup (one file per table) into an empty Neon database, in one
 * transaction. It refuses to run if any review is already there, so it can never
 * overwrite reviews done after the move.
 *
 *   npx tsx scripts/neon-load.ts ~/yalla-cards-backup/2026-12-22
 */
import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import { config } from "dotenv";
import { Client } from "pg";
import { neonUrl } from "./neon-url";

config({ path: ".env.local", quiet: true });

async function main() {
  const dir = process.argv[2];
  if (!dir) throw new Error("usage: neon-load.ts <backup folder>");
  const db = new Client({ connectionString: neonUrl() });
  await db.connect();
  try {
    const { rows: [{ n }] } = await db.query("select count(*)::int n from review_log");
    if (n > 0) throw new Error(`review_log already has ${n} rows; nothing was loaded`);
    const tables = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5))
      .filter((t) => t !== "_schema_migrations");
    const { rows: fks } = await db.query<{ child: string; parent: string }>(
      `select conrelid::regclass::text child, confrelid::regclass::text parent
       from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace and conrelid <> confrelid`);
    // Parents before children
    const order: string[] = [];
    const visit = (t: string, path: string[]) => {
      if (order.includes(t)) return;
      if (path.includes(t)) throw new Error(`circular foreign keys: ${[...path, t].join(" > ")}`);
      for (const f of fks) if (f.child === t && tables.includes(f.parent)) visit(f.parent, [...path, t]);
      order.push(t);
    };
    tables.forEach((t) => visit(t, []));

    await db.query("begin");
    try {
      // The migrations put seed rows in some tables; the backup has the real ones
      await db.query(`truncate ${order.map((t) => `"${t}"`).join(", ")}`);
      for (const t of order) {
        const json = readFileSync(join(dir, `${t}.json`), "utf8");
        const want = JSON.parse(json).length;
        const { rows: cols } = await db.query<{ c: string }>(
          `select quote_ident(column_name) c from information_schema.columns
           where table_schema = 'public' and table_name = $1 and is_generated = 'NEVER'`, [t]);
        const list = cols.map((c) => c.c).join(", ");
        const r = await db.query(
          `insert into "${t}" (${list}) overriding system value
           select ${list} from json_populate_recordset(null::"${t}", $1::json)`, [json]);
        if (r.rowCount !== want) throw new Error(`${t}: ${r.rowCount} of ${want} rows`);
        console.log(`  ${t}: ${r.rowCount}`);
      }
      // Serial columns continue after the loaded rows
      const { rows: seqs } = await db.query<{ t: string; c: string; s: string }>(
        `select table_name t, column_name c, pg_get_serial_sequence(quote_ident(table_name), column_name) s
         from information_schema.columns where table_schema = 'public'
         and pg_get_serial_sequence(quote_ident(table_name), column_name) is not null`);
      for (const q of seqs)
        await db.query(`select setval($1, coalesce((select max("${q.c}") from "${q.t}"), 0) + 1, false)`, [q.s]);
      await db.query("commit");
    } catch (err) {
      await db.query("rollback");
      throw err;
    }
    console.log(`✓ ${order.length} tables`);
  } finally {
    await db.end();
  }
}

main().catch((err) => { console.error(err.message); process.exit(1); });
