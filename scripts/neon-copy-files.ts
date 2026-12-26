/**
 * Copies the files of the old Supabase storage to Neon, under the same bucket and path.
 * Two sources: an identical original on this Mac (same size and same MD5), or Supabase
 * itself once it is no longer blocked. Safe to rerun: a file that is there is skipped.
 * It only reads from the Mac and from Supabase, and never overwrites.
 *
 *   npx tsx scripts/neon-copy-files.ts                   # what is missing, what is on this Mac
 *   npx tsx scripts/neon-copy-files.ts --apply           # copy the originals on this Mac
 *   npx tsx scripts/neon-copy-files.ts --supabase --apply   # copy the rest, after the block ends
 */
import { execFileSync } from "child_process";
import { createHash } from "crypto";
import { readFileSync, statSync } from "fs";
import { homedir } from "os";
import { join } from "path";
import { config } from "dotenv";
import { files } from "../lib/storage";
import { presign } from "../lib/s3";

config({ path: ".env.local", quiet: true });
const APPLY = process.argv.includes("--apply");
const SUPABASE = process.argv.includes("--supabase");
const FOLDERS = ["Downloads", "Movies", "Music", "Desktop", "Documents", "Sync"].map((d) => join(homedir(), d));

type Old = { bucket: string; name: string; size: number; etag: string; type: string };
const md5 = (b: Buffer) => createHash("md5").update(b).digest();

/** S3's ETag: the MD5, or for a file sent in parts the MD5 of the parts' MD5s and "-<parts>". */
function sameContent(body: Buffer, etag: string): boolean {
  const [hash, parts] = etag.split("-");
  if (!parts) return md5(body).toString("hex") === hash;
  for (const mb of [5, 6, 8, 10, 16, 50]) {
    const size = mb * 1024 * 1024;
    if (Math.ceil(body.length / size) !== Number(parts)) continue;
    const sums = Array.from({ length: Number(parts) }, (_, i) => md5(body.subarray(i * size, (i + 1) * size)));
    if (md5(Buffer.concat(sums)).toString("hex") === hash) return true;
  }
  return false;
}

async function oldFiles(): Promise<Old[]> {
  const ref = new URL(process.env.OLD_SUPABASE_URL!).hostname.split(".")[0];
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: `select bucket_id bucket, name, (metadata->>'size')::bigint::int size,
      trim('"' from metadata->>'eTag') etag, metadata->>'mimetype' type from storage.objects
      where metadata->>'size' is not null order by bucket_id, name` }),
  });
  if (!res.ok) throw new Error(`Supabase list ${res.status}`);
  return res.json();
}

function onThisMac(sizes: Set<number>): Map<number, string[]> {
  let out = "";
  try {
    out = execFileSync("find", [...FOLDERS, "-type", "d", "(", "-name", "node_modules", "-o", "-name", ".git", ")", "-prune",
      "-o", "-type", "f", "-size", "+2k", "-print"], { maxBuffer: 1 << 30, stdio: ["ignore", "pipe", "ignore"] }).toString();
  } catch (e) {
    out = String((e as { stdout?: Buffer }).stdout ?? ""); // a folder that may not be read
  }
  const found = new Map<number, string[]>();
  for (const file of out.split("\n")) {
    if (!/\.(m4a|mp3|mp4|wav|ogg|opus|webm|aac|jpe?g|png|webp|zip)$/i.test(file)) continue;
    let size = 0;
    try { size = statSync(file).size; } catch { continue; }
    if (sizes.has(size)) found.set(size, [...(found.get(size) ?? []), file]);
  }
  return found;
}

const mb = (list: Old[]) => `${list.length} files, ${(list.reduce((n, f) => n + f.size, 0) / 1e6).toFixed(0)}MB`;

async function main() {
  const old = await oldFiles();
  const there: boolean[] = [];
  for (let i = 0; i < old.length; i += 8) {
    there.push(...await Promise.all(old.slice(i, i + 8).map(async (f) => {
      const { status } = await fetch(presign("HEAD", `${process.env.NEON_S3_BUCKET}/${f.bucket}/${f.name}`, 600), { method: "HEAD" });
      if (status !== 200 && status !== 404) throw new Error(`Neon storage answered ${status}`);
      return status === 200;
    })));
  }
  const missing = old.filter((_, i) => !there[i]);
  console.log(`old storage: ${mb(old)}; not in Neon yet: ${mb(missing)}`);

  const local = SUPABASE ? new Map<number, string[]>() : onThisMac(new Set(missing.map((f) => f.size)));
  const copied: Old[] = [], left: Old[] = [];
  const one = async (f: Old) => {
    let body: Buffer | undefined;
    if (SUPABASE) {
      if (!APPLY) { left.push(f); return; }
      const path = f.name.split("/").map(encodeURIComponent).join("/");
      const res = await fetch(`${process.env.OLD_SUPABASE_URL}/storage/v1/object/${f.bucket}/${path}`,
        { headers: { Authorization: `Bearer ${process.env.OLD_SUPABASE_SERVICE_ROLE_KEY}` } });
      if (res.status === 402) throw new Error("Supabase is still blocked (402)");
      if (res.ok) body = Buffer.from(await res.arrayBuffer());
    } else {
      for (const file of local.get(f.size) ?? []) {
        const b = readFileSync(file);
        if (sameContent(b, f.etag)) { body = b; break; }
      }
    }
    if (!body || body.length !== f.size) { left.push(f); return; }
    if (APPLY) {
      const { error } = await files.from(f.bucket).upload(f.name, body, { contentType: f.type });
      if (error) { console.log(`  ${f.bucket}/${f.name}: ${error.message}`); left.push(f); return; }
    }
    copied.push(f);
  };
  // Four at a time
  const queue = [...missing];
  await Promise.all([1, 2, 3, 4].map(async () => { for (let f; (f = queue.shift()); ) await one(f); }));
  console.log(`${APPLY ? "copied" : "can copy"}: ${mb(copied)}; left: ${mb(left)}`);
  for (const f of left) console.log(`  ${f.bucket}/${f.name}  ${(f.size / 1e6).toFixed(1)}MB`);
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
