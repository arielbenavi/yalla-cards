import { test, expect } from "@playwright/test";
import { login } from "./helpers";
import { createUserCookieValue, widgetKey } from "../../lib/auth";

test("widget words: only with the key, 48 hours ahead", async ({ request }) => {
  expect((await request.get("/api/widget")).status()).toBe(401);
  expect((await request.get("/api/widget", { headers: { Authorization: "Bearer wrong" } })).status()).toBe(401);
  const res = await request.get("/api/widget?tz=-120", { headers: { Authorization: `Bearer ${widgetKey()}` } });
  expect(res.status()).toBe(200);
  const { words } = await res.json();
  expect(words).toHaveLength(48);
  expect(Math.abs(words[0].hour - Math.floor(Date.now() / 3_600_000))).toBeLessThanOrEqual(1);
  for (const w of words) expect(w.he && w.nikud).toBeTruthy();
});

test("widget page: the admin copies the script; another user does not see it", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "yalla_user", value: createUserCookieValue("someone@example.com").value, url: baseURL! }]);
  await page.goto("/admin/widget");
  await expect(page).not.toHaveURL(/admin\/widget$/);
  await context.clearCookies();

  await login(page);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/admin");
  await page.getByRole("link", { name: "מילה על מסך הנעילה" }).click();
  await page.getByRole("button", { name: "העתק סקריפט" }).click();
  await expect(page.getByRole("button", { name: "הועתק ✓" })).toBeVisible();
  const script = await page.evaluate(() => navigator.clipboard.readText());
  expect(script).toContain(widgetKey());
  expect(script).toContain("/api/widget");
});
