import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";

process.env.AUTH_SECRET = "unit-test";
import { createAuthCookieValue, createUserCookieValue, isAllowedEmail, isValidAuthCookie, readUserCookie } from "../../lib/auth";
import { GOOGLE_CLIENT_ID, googleUrl, readGoogleToken } from "../../lib/google-login";
import { safeNext } from "../../lib/auth-handoff";

// Sign-in with Google (26.12.2026: moved out of Supabase). Everything that lets someone in is here.
async function main() {
  const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const keys = async () => [{ ...pair.publicKey.export({ format: "jwk" }), kid: "k1" }];
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const good = { iss: "https://accounts.google.com", aud: GOOGLE_CLIENT_ID, exp: Date.now() / 1000 + 3600, email: "Someone@Example.com", email_verified: true, nonce: "n1" };
  const token = (claims: object, head: object = {}, key = pair.privateKey) => {
    const text = `${b64({ alg: "RS256", kid: "k1", ...head })}.${b64({ ...good, ...claims })}`;
    return `${text}.${sign("sha256", Buffer.from(text), key).toString("base64url")}`;
  };

  assert.deepEqual(await readGoogleToken(token({}), keys), { email: "someone@example.com", nonce: "n1" });
  const refused: [string, string][] = [
    ["another key", token({}, {}, other.privateKey)],
    ["unknown key id", token({}, { kid: "k2" })],
    ["no algorithm", token({}, { alg: "none" })],
    ["another app", token({ aud: "someone-else" })],
    ["another issuer", token({ iss: "https://evil.example" })],
    ["expired", token({ exp: Date.now() / 1000 - 120 })],
    ["no expiry", token({ exp: undefined })],
    ["email not verified", token({ email_verified: false })],
    ["no nonce", token({ nonce: undefined })],
    ["changed after signing", token({}).replace(/\.[^.]+\./, `.${b64({ ...good, email: "ariel@example.com" })}.`)],
    ["garbage", "abc"],
  ];
  for (const [why, t] of refused) await assert.rejects(readGoogleToken(t, keys), Error, why);

  // The cookie: carries the email, ends after 30 days, renews from the middle, cannot be edited
  const now = Date.now();
  const { value } = createUserCookieValue("Ariel@Example.com", now);
  assert.deepEqual(readUserCookie(value, now), { email: "ariel@example.com", renew: false });
  assert.equal(readUserCookie(value, now + 16 * 86400_000)?.renew, true);
  assert.equal(readUserCookie(value, now + 31 * 86400_000), null);
  const [, expiry, signature] = value.split(".");
  assert.equal(readUserCookie(`${Buffer.from("x@example.com").toString("base64url")}.${expiry}.${signature}`, now), null);
  assert.equal(readUserCookie(`${value.split(".")[0]}.${Number(expiry) + 1}.${signature}`, now), null);
  for (const bad of [undefined, "", "a.b", "a.b.c", value + ".x"]) assert.equal(readUserCookie(bad, now), null);
  // A user cookie never opens the admin door, and the admin cookie names no user
  assert.equal(isValidAuthCookie(value), false);
  assert.equal(isValidAuthCookie(`${expiry}.${signature}`), false);
  assert.equal(isValidAuthCookie(createAuthCookieValue().value), true);
  assert.equal(readUserCookie(createAuthCookieValue().value), null);

  process.env.ALLOWED_EMAILS = "a@example.com, B@example.com";
  assert.deepEqual(["A@example.com", "b@example.com", "c@example.com"].map(isAllowedEmail), [true, true, false]);

  for (const bad of ["//evil.com", "/\\evil.com", "@evil.com", "https://evil.com", "", null, "/a\\b"]) assert.equal(safeNext(bad), "/review", String(bad));
  assert.equal(safeNext("/cards?x=1"), "/cards?x=1");

  const url = new URL(googleUrl("https://yalla.example", "n1", "web"));
  assert.equal(url.searchParams.get("redirect_uri"), "https://yalla.example/auth/callback");
  assert.equal(url.searchParams.get("nonce"), "n1");
  console.log("google login ok");
}
void main().catch((e) => { console.error(e); process.exit(1); });
