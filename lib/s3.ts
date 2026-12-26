import { createHash, createHmac } from "node:crypto";

// Files (recordings, pictures, imports, report screenshots) are in Neon object storage, which speaks
// S3. Every request here, also our own, is one signed link (AWS Signature V4, in the query string).

const hmac = (key: string | Buffer, s: string) => createHmac("sha256", key).update(s).digest();
const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());

export type S3Config = { endpoint: string; region: string; accessKeyId: string; secretAccessKey: string };

export function s3Config(): S3Config {
  return {
    endpoint: process.env.NEON_S3_ENDPOINT_URL_S3!,
    region: process.env.NEON_S3_REGION!,
    accessKeyId: process.env.NEON_S3_ACCESS_KEY_ID!,
    secretAccessKey: process.env.NEON_S3_SECRET_ACCESS_KEY!,
  };
}

/** path: "bucket/key", or "bucket" with a list query. */
export function presign(
  method: "GET" | "PUT" | "DELETE" | "HEAD",
  path: string,
  seconds: number,
  query: Record<string, string> = {},
  cfg: S3Config = s3Config(),
  now = new Date()
): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = stamp.slice(0, 8);
  const scope = `${day}/${cfg.region}/s3/aws4_request`;
  const { origin, host } = new URL(cfg.endpoint);
  const uri = "/" + path.split("/").map(enc).join("/");
  const params: Record<string, string> = {
    ...query,
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${cfg.accessKeyId}/${scope}`,
    "X-Amz-Date": stamp,
    "X-Amz-Expires": String(seconds),
    "X-Amz-SignedHeaders": "host",
  };
  const qs = Object.keys(params).map((k) => `${enc(k)}=${enc(params[k])}`).sort().join("&");
  const canonical = [method, uri, qs, `host:${host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", stamp, scope, createHash("sha256").update(canonical).digest("hex")].join("\n");
  const key = hmac(hmac(hmac(hmac("AWS4" + cfg.secretAccessKey, day), cfg.region), "s3"), "aws4_request");
  return `${origin}${uri}?${qs}&X-Amz-Signature=${hmac(key, toSign).toString("hex")}`;
}
