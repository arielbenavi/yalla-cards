import { test, expect } from "@playwright/test";

// iPhone app sign-in (app/login/page.tsx googleInApp): Google returns the
// Safari sheet to /auth/phone, which stores the code; the app collects it once.
test("auth handoff: the code left by the Safari sheet is read once", async ({ page, request }) => {
  const nonce = crypto.randomUUID() + crypto.randomUUID();
  await page.goto(`/auth/phone?nonce=${nonce}&code=test-code-123`);
  await expect(page.locator("#msg")).toContainText("נכנסת");

  const first = await (await request.get(`/api/auth/handoff?nonce=${nonce}`)).json();
  expect(first.code).toBe("test-code-123");
  const second = await (await request.get(`/api/auth/handoff?nonce=${nonce}`)).json();
  expect(second.code).toBeNull();

  expect((await request.get(`/api/auth/handoff?nonce=short`)).status()).toBe(400);
});

test("auth handoff: a sheet without a code says the sign-in failed", async ({ page }) => {
  await page.goto(`/auth/phone?nonce=${crypto.randomUUID() + crypto.randomUUID()}`);
  await expect(page.locator("#msg")).toContainText("לא הושלמה");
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
