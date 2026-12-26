/**
 * Points this computer at the Neon database: SUPABASE_URL becomes Neon's Data API and
 * SUPABASE_SERVICE_ROLE_KEY a token for the role service_role, signed here with NEON_JWT_PRIVATE_KEY
 * for ten years. The Supabase values stay in .env.local as OLD_SUPABASE_*. Prints no secret.
 *   npx tsx scripts/neon-token.ts          (docs/neon.md)
 */
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "dotenv";

const FILE = ".env.local";
let text = readFileSync(FILE, "utf8");
const env = parse(text);
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const body = `${b64({ alg: "RS256", typ: "JWT", kid: "yalla-1" })}.${b64({ role: "service_role", sub: "yalla-server", iat: now, exp: now + 10 * 365 * 86400 })}`;
const key = createPrivateKey({ key: Buffer.from(env.NEON_JWT_PRIVATE_KEY, "base64"), format: "der", type: "pkcs8" });
const token = `${body}.${sign("sha256", Buffer.from(body), key).toString("base64url")}`;

function set(name: string, value: string) {
  const line = new RegExp(`^${name}=.*$`, "m");
  text = line.test(text) ? text.replace(line, () => `${name}=${value}`) : `${text.trimEnd()}\n${name}=${value}\n`;
}
for (const name of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) if (!env[`OLD_${name}`]) set(`OLD_${name}`, env[name]);
set("SUPABASE_URL", env.NEON_DATA_API_URL);
set("SUPABASE_SERVICE_ROLE_KEY", token);
writeFileSync(FILE, text);
console.log("✓ .env.local points at Neon");
