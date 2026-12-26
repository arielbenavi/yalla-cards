import type { SupabaseClient } from "@supabase/supabase-js";
import { presign } from "./s3";

// The file calls the app uses, with the names supabase-js gives them, over Neon object storage
// (lib/s3.ts). There is one real bucket; the old bucket name is the first part of the key.
// Server and scripts only. The browser uploads with lib/upload.ts.

type Fail = { message: string };
const at = (bucket: string, path: string) => `${process.env.NEON_S3_BUCKET ?? "uploads"}/${bucket}/${path}`;

async function send(method: "GET" | "PUT" | "HEAD", path: string, init: RequestInit = {}): Promise<{ res: Response | null; error: Fail | null }> {
  try {
    const res = await fetch(presign(method, path, 600), { ...init, method, cache: "no-store" });
    return { res, error: res.ok ? null : { message: `storage ${method} ${res.status}` } };
  } catch (e) {
    return { res: null, error: { message: e instanceof Error ? e.message : String(e) } };
  }
}

function bucketFiles(bucket: string) {
  const link = (path: string, seconds: number) => presign("GET", at(bucket, path), seconds);
  return {
    // A link is made here without a request, so it does not tell whether the file exists
    async createSignedUrl(path: string, seconds: number) {
      return { data: { signedUrl: link(path, seconds) }, error: null };
    },
    async createSignedUrls(paths: string[], seconds: number) {
      return { data: paths.map((path) => ({ path, signedUrl: link(path, seconds), error: null })), error: null };
    },
    async createSignedUploadUrl(path: string) {
      return { data: { path, signedUrl: presign("PUT", at(bucket, path), 2 * 3600) }, error: null };
    },
    async download(path: string) {
      const { res, error } = await send("GET", at(bucket, path));
      return error || !res ? { data: null, error: error! } : { data: await res.blob(), error: null };
    },
    async upload(path: string, body: Blob | Buffer | Uint8Array, opts: { contentType?: string; upsert?: boolean } = {}) {
      // As before: without upsert a file that is there is never overwritten
      if (!opts.upsert) {
        const { res, error } = await send("HEAD", at(bucket, path));
        if (res?.ok) return { data: null, error: { message: "The resource already exists" } };
        if (res?.status !== 404) return { data: null, error: error! };
      }
      const contentType = opts.contentType ?? (body instanceof Blob && body.type ? body.type : "application/octet-stream");
      const { error } = await send("PUT", at(bucket, path), { body: body as BodyInit, headers: { "Content-Type": contentType } });
      return error ? { data: null, error } : { data: { path }, error: null };
    },
  };
}

export const files = { from: bucketFiles };

/** The same client, with `.storage` going to Neon. */
export function withFiles<T extends SupabaseClient>(client: T): Omit<T, "storage"> & { storage: typeof files } {
  Object.defineProperty(client, "storage", { value: files });
  return client as unknown as Omit<T, "storage"> & { storage: typeof files };
}
