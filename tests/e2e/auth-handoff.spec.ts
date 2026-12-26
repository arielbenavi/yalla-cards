import { test, expect } from "@playwright/test";
import { createUserCookieValue } from "../../lib/auth";
import { supabaseAdmin } from "../../lib/supabase";

// Google sign-in (lib/google-login.ts). Google itself is not called: its signed answer is checked in
// tests/unit/google-login.test.ts. The database comes from global-setup's .env.local.

test("google login: starts at Google with a nonce kept in a cookie", async ({ request }) => {
  const res = await request.get("/auth/google?next=/cards", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  const url = new URL(res.headers()["location"]);
  expect(url.host).toBe("accounts.google.com");
  expect(url.searchParams.get("redirect_uri")).toBe("http://localhost:3000/auth/callback");
  const cookie = res.headers()["set-cookie"];
  expect(cookie).toContain(url.searchParams.get("nonce")!);
  expect(cookie).toMatch(/httponly/i);
  expect(cookie).toMatch(/samesite=none/i);
});

test("google login: an answer Google did not sign lets nobody in", async ({ request }) => {
  const res = await request.post("/auth/callback", { form: { id_token: "a.b.c", state: "web" }, maxRedirects: 0 });
  expect(res.status()).toBe(303);
  expect(res.headers()["location"]).toContain("/login?error=oauth_failed");
  expect(res.headers()["set-cookie"] ?? "").not.toContain("yalla_user=");
  const phone = await request.post("/auth/callback", { form: { id_token: "a.b.c", state: "phone" } });
  expect(await phone.text()).toContain("לא הושלמה");
});

// iPhone app: Safari leaves the email under the nonce, the app that started collects it once
test("auth handoff: only the web view that started gets the sign-in, and once", async ({ request, playwright, baseURL }) => {
  const { nonce, url } = await (await request.get("/auth/google?phone=1")).json();
  expect(new URL(url).searchParams.get("state")).toBe("phone");
  const { error } = await supabaseAdmin().from("auth_handoff").insert({ nonce, code: "handoff-test@example.com" });
  expect(error).toBeNull();
  try {
    const stranger = await playwright.request.newContext({ baseURL });
    expect((await (await stranger.get(`/api/auth/handoff?nonce=${nonce}`)).json()).ok).toBe(false);
    await stranger.dispose();

    const first = await request.get(`/api/auth/handoff?nonce=${nonce}`);
    expect((await first.json()).ok).toBe(true);
    expect(first.headers()["set-cookie"]).toContain("yalla_user=");
    expect((await (await request.get(`/api/auth/handoff?nonce=${nonce}`)).json()).ok).toBe(false);
    // Signed in, and not as admin
    expect((await (await request.get("/api/auth/me")).json()).isAdmin).toBe(false);
  } finally {
    await supabaseAdmin().from("auth_handoff").delete().eq("nonce", nonce);
  }
  expect((await request.get(`/api/auth/handoff?nonce=short`)).status()).toBe(400);
});

// Until 26.12 a Google login was sent away from the admin pages, Ariel's too
test("google login: the admin pages open for Ariel and for nobody else", async ({ request }) => {
  const open = async (email: string) =>
    (await request.get("/notes", { maxRedirects: 0, headers: { cookie: `yalla_user=${createUserCookieValue(email).value}` } }));
  expect((await open("ariel5rols@gmail.com")).status()).toBe(200);
  const other = await open("someone@example.com");
  expect(other.status()).toBe(307);
  expect(new URL(other.headers()["location"], "http://localhost:3000").pathname).not.toBe("/notes");
});

test("login: a failed Google return shows a message", async ({ page }) => {
  await page.goto("/login?error=oauth_failed");
  await expect(page.getByTestId("login-failed")).toBeVisible();
  await page.goto("/login");
  await expect(page.getByTestId("login-failed")).toHaveCount(0);
});

// 22.12: the database was over its limit; the page stayed on "מתחבר..." and Google showed raw error text
test("login: with the server down the page says so and the button comes back", async ({ page }) => {
  await page.route("**/api/auth/handoff**", (r) => r.fulfill({ status: 503, json: { error: "database unavailable" } }));
  await page.goto("/login");
  await page.getByRole("button", { name: "כניסה עם Google" }).click();
  await expect(page.getByTestId("server-down")).toBeVisible();
  await expect(page.getByRole("button", { name: "כניסה עם Google" })).toBeEnabled();
  expect(page.url()).toContain("/login");
});
