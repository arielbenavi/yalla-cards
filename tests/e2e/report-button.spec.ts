import { test, expect } from "@playwright/test";
import { login } from "./helpers";

// The report button on every screen (Ariel, 21.12): his words and the screen they came from.
type Sent = { id: string; body: string; context: { path: string; text: string; viewport: string }; screenshot: string | null };

const button = { name: "דיווח על המסך הזה" };

test("a report carries the text, the screen and a screenshot; typing it does not touch the page", async ({ page }) => {
  await login(page);
  const sent: Sent[] = [];
  await page.route("**/api/reports", (r) => {
    sent.push(r.request().postDataJSON());
    return r.fulfill({ json: { ok: true } });
  });
  let pageKeys = 0;
  await page.exposeFunction("countKey", () => pageKeys++);
  await page.goto("/practice?from=report-test", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => window.addEventListener("keydown", () => (window as unknown as { countKey(): void }).countKey()));

  await page.getByRole("button", button).click();
  const dialog = page.getByRole("dialog", { name: "דיווח" });
  await expect(dialog.getByRole("button", { name: "שמירה" })).toBeDisabled();
  await expect(dialog.getByAltText("צילום המסך")).toBeVisible({ timeout: 15_000 });
  await dialog.getByRole("textbox").pressSequentially("הכפתור 1 לא עובד");
  await dialog.getByRole("button", { name: "שמירה" }).click();

  await expect(page.getByRole("status")).toHaveText("הדיווח נשמר");
  await expect(dialog).toHaveCount(0);
  expect(sent).toHaveLength(1);
  expect(sent[0].body).toBe("הכפתור 1 לא עובד");
  expect(sent[0].context.path).toBe("/practice?from=report-test");
  expect(sent[0].context.text).toContain("תרגול");
  expect(sent[0].context.text).not.toContain("מה לתקן");
  expect(sent[0].screenshot).toMatch(/^data:image\/jpeg;base64,/);
  expect(sent[0].screenshot!.length).toBeGreaterThan(5_000);
  expect(pageKeys, "keys typed in the report must not reach the page").toBe(0);
});

test("a report that cannot be sent waits on the device and goes out at the next visit", async ({ page }) => {
  await login(page);
  let online = false;
  const sent: Sent[] = [];
  await page.route("**/api/reports", (r) => {
    if (!online) return r.abort();
    sent.push(r.request().postDataJSON());
    return r.fulfill({ json: { ok: true } });
  });
  await page.goto("/practice", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", button).click();
  await page.getByRole("dialog", { name: "דיווח" }).getByRole("textbox").fill("בלי רשת");
  await page.getByRole("button", { name: "שמירה" }).click();
  await expect(page.getByRole("status")).toContainText("נשמר במכשיר");
  online = true;
  await page.goto("/browse", { waitUntil: "domcontentloaded" });
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ body: "בלי רשת", context: { path: "/practice" } });
  await expect.poll(() => page.evaluate(() => localStorage.getItem("yalla-reports"))).toBe("[]");
});

test("the button is there on every main screen, inside the window; without the login a report is refused", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  expect((await request.post("/api/reports", { data: { body: "x" } })).status()).toBe(403);
  await login(page);
  for (const path of ["/review", "/browse", "/practice", "/watch", "/feed", "/notes"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", button), path).toBeInViewport({ ratio: 1 });
  }
});
