import assert from "node:assert/strict";
import { withFiles } from "../../lib/storage";
import type { SupabaseClient } from "@supabase/supabase-js";

// File links (lib/s3.ts, lib/storage.ts): made without a request, a private bucket, the old bucket
// name first in the path. No network here.
Object.assign(process.env, {
  NEON_S3_ENDPOINT_URL_S3: "https://files.example",
  NEON_S3_ACCESS_KEY_ID: "id",
  NEON_S3_SECRET_ACCESS_KEY: "very-secret",
  NEON_S3_REGION: "eu-central-1",
  NEON_S3_BUCKET: "uploads",
});

async function main() {
  const { storage } = withFiles({} as SupabaseClient);
  const rec = storage.from("recordings");
  const { data } = await rec.createSignedUrl("clips/א ב.mp3", 600);
  const url = new URL(data.signedUrl);
  // public/sw.js knows a clip by this path
  assert.equal(url.pathname, `/uploads/recordings/clips/${encodeURIComponent("א ב")}.mp3`);
  assert.equal(url.searchParams.get("X-Amz-Expires"), "600");
  assert.match(url.searchParams.get("X-Amz-Signature") ?? "", /^[0-9a-f]{64}$/);
  assert.ok(!data.signedUrl.includes("very-secret"));

  const many = await rec.createSignedUrls(["a.mp3", "b.mp3"], 60);
  assert.deepEqual(many.data.map((d) => d.path), ["a.mp3", "b.mp3"]);
  const put = await rec.createSignedUploadUrl("a.mp3");
  assert.notEqual(new URL(put.data.signedUrl).searchParams.get("X-Amz-Signature"), new URL(many.data[0].signedUrl).searchParams.get("X-Amz-Signature"));

  // Without upsert a file that is there is never overwritten
  const calls: string[] = [];
  let there = true;
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    calls.push(init.method!);
    return new Response(null, { status: init.method === "HEAD" && !there ? 404 : 200 });
  }) as typeof fetch;
  assert.ok((await rec.upload("a.mp3", Buffer.from("x"))).error);
  assert.deepEqual(calls.splice(0), ["HEAD"]);
  there = false;
  assert.equal((await rec.upload("a.mp3", Buffer.from("x"))).error, null);
  assert.deepEqual(calls.splice(0), ["HEAD", "PUT"]);
  assert.equal((await rec.upload("a.mp3", Buffer.from("x"), { upsert: true })).error, null);
  assert.deepEqual(calls, ["PUT"]);
  console.log("s3 ok");
}
void main().catch((e) => { console.error(e); process.exit(1); });
