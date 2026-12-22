import { test, expect } from "@playwright/test";
import { login } from "./helpers";

// 22.12: the database was blocked, so every page went to /login and the cards on the phone
// could be reached only in airplane mode. Nothing here reads or writes the real database.
test("server down: the login opens the offline review and a grade is kept", async ({ page, context }) => {
  await page.route("**/api/auth/handoff**", (r) => r.fulfill({ status: 503, json: { error: "database unavailable" } }));
  // Also the worker's own requests, and the hidden pages opened later
  await context.route("**/api/mobile/**", (r) => r.fulfill({ status: 500, json: { error: "database unavailable" } }));
  await context.route("**/api/proverbs", (r) => r.fulfill({ status: 500, json: {} }));
  await login(page);
  // Off in automated browsers (components/OfflineSupport.tsx), so registered here
  await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(async () => (await (await caches.open("yalla-shell-v1")).keys()).length)).toBe(5);
  await page.evaluate(() => {
    const srs = { due: new Date(Date.now() - 3600_000).toISOString(), stability: 5, difficulty: 5, elapsed_days: 5, scheduled_days: 5, learning_steps: 0, reps: 3, lapses: 0, state: 2, last_review: new Date(Date.now() - 5 * 86_400_000).toISOString() };
    const card = { card_srs_id: "test-srs", card_id: "test-card", direction: "he_to_ar", hebrew_meaning: "בית", translit_nikud: "בֵּית", arabic_script: "بيت", item_type: "word", notes: null, clip_path: null, audio_start_sec: null, audio_end_sec: null, lesson_date: "", srs };
    localStorage.setItem("deck.json", JSON.stringify({ generated_at: new Date().toISOString(), cards: [card], reviews: [], audio: {} }));
  });
  await context.clearCookies();

  // Not signed in: any page lands on the login, which offers the cards by itself
  await page.goto("/review");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByTestId("server-down")).toBeVisible();
  await page.getByTestId("open-offline").click();
  await expect(page).toHaveURL(/\/app\/index\.html/);

  await page.getByRole("button", { name: "התחל תרגול" }).click();
  await page.getByRole("button", { name: "הצג תשובה" }).click();
  await page.getByRole("button", { name: "טוב", exact: true }).click();
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("pending.json") ?? "[]"));
  await expect.poll(async () => (await kept()).length).toBe(1);
  // The sync after the grade failed; it is still there after a reload
  await page.waitForTimeout(1500);
  await page.reload();
  expect((await kept())[0]).toMatchObject({ card_srs_id: "test-srs", rating: 3 });
});

test("server down without cards on the device: no offline button", async ({ page }) => {
  await page.route("**/api/auth/handoff**", (r) => r.fulfill({ status: 503, json: {} }));
  await page.goto("/login");
  await page.getByRole("button", { name: "כניסה עם Google" }).click();
  await expect(page.getByTestId("server-down")).toBeVisible();
  await expect(page.getByTestId("open-offline")).toHaveCount(0);
});
