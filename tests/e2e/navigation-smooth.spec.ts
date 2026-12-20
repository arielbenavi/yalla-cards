import { test, expect, type Page } from "@playwright/test";
import { login } from "./helpers";

// Moving between the daily review, the general review and תכנים (19.12.2026, "clumsy"):
// no false "no results", nothing loaded twice, the place is kept, nothing jumps in late.

const card = (n: number) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`, hebrew_meaning: `מילה ${n}`, translit_nikud: `כִּלְמֵה ${n}`,
  arabic_script: "كلمة", item_type: "word", notes: null, plural_form: null, clip_path: null, audio_url: null,
  lesson_id: null, self_score: null, audio_start_sec: null, audio_end_sec: null, recording_id: null,
  lessons: null, card_srs: [], focused: { state: "untested", score: null, attempts: 0 },
});

/** /api/browse answers with three cards of 1500, after `delay(url)` ms. Returns the calls made. */
async function mockBrowse(page: Page, delay: (url: URL) => number = () => 0, status = () => 200) {
  const calls: string[] = [];
  await page.route("**/api/browse?*", async (route) => {
    const url = new URL(route.request().url());
    calls.push(url.search);
    await new Promise((r) => setTimeout(r, delay(url)));
    const q = url.searchParams.get("q");
    const cards = q ? [{ ...card(9), hebrew_meaning: `תוצאה ${q}` }] : [card(1), card(2), card(3)];
    await route.fulfill({ status: status(), json: { cards, total: q ? 1 : 1500 } }).catch(() => {});
  });
  return calls;
}

test("the general review says loading, not nothing-found, until the cards arrive", async ({ page }) => {
  await login(page);
  await mockBrowse(page, () => 1500);
  await page.goto("/browse", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("טוען").first()).toBeVisible();
  await expect(page.getByText("לא נמצאו כרטיסים")).toHaveCount(0);
  await expect(page.getByText("מילה 1")).toBeVisible();
  await expect(page.getByTestId("browse-total")).toContainText("1500");
});

test("switching daily ↔ general keeps the card and does not load again", async ({ page }) => {
  await login(page);
  const calls = await mockBrowse(page);
  await page.goto("/browse");
  await expect(page.getByText("מילה 1")).toBeVisible();
  await page.getByRole("button", { name: "הצג תשובה" }).click();
  await page.getByRole("button", { name: "דלג" }).click();
  await expect(page.getByText("מילה 2")).toBeVisible();
  const before = calls.length;
  const bar = page.getByTestId("review-switch");
  await bar.getByRole("link", { name: "חזרה יומית" }).click();
  await expect(page).toHaveURL(/\/review$/);
  await bar.getByRole("link", { name: "חזרה כללית" }).click();
  await expect(page).toHaveURL(/\/browse$/);
  await expect(page.getByText("מילה 2")).toBeVisible();
  await page.waitForTimeout(600);
  expect(calls.length).toBe(before);
  // a filter still searches after coming back
  await page.locator('input[type="search"]').fill("שלום");
  await expect(page.getByText("תוצאה שלום")).toBeVisible();
});

test("a slow old answer does not replace a newer one; a failed load offers a retry", async ({ page }) => {
  await login(page);
  let fail = false;
  await mockBrowse(page, (u) => (u.searchParams.get("q") === "א" ? 2000 : 0), () => (fail ? 500 : 200));
  await page.goto("/browse");
  await expect(page.getByText("מילה 1")).toBeVisible();
  const box = page.locator('input[type="search"]');
  const slow = page.waitForRequest((r) => r.url().includes("/api/browse") && new URL(r.url()).searchParams.get("q") === "א");
  await box.fill("א");
  await slow;
  await box.fill("אב");
  await expect(page.getByText("תוצאה אב")).toBeVisible();
  await page.waitForTimeout(2200);
  await expect(page.getByText("תוצאה אב")).toBeVisible();
  fail = true;
  await box.fill("אבג");
  await expect(page.getByText("הכרטיסים לא נטענו")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "לנסות שוב" }).click();
  await expect(page.getByText("תוצאה אבג")).toBeVisible();
});

test("תכנים shows the last video list and 'continue' before the server answers", async ({ page }) => {
  await login(page);
  await page.goto("/content");
  await expect(page.getByTestId("watch-list").locator("a").first()).toBeVisible({ timeout: 15000 });
  await page.waitForFunction(() => !!localStorage.getItem("yc_watch_list"));
  const continued = await page.getByTestId("continue-series").count();
  await page.route(/\/api\/(media\/list|content\/progress)/, () => {}); // never answers
  await page.goto("/content", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("watch-list").locator("a").first()).toBeVisible();
  if (continued) await expect(page.getByTestId("continue-series")).toBeVisible();
});

test("at phone width no screen of the bar is wider than the phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  for (const path of ["/review", "/browse", "/content", "/feed", "/inflection-drill"]) {
    await page.goto(path);
    if (path === "/content") await expect(page.getByTestId("watch-list").locator("a").first()).toBeVisible({ timeout: 15000 });
    else await page.waitForTimeout(1500);
    const wide = await page.evaluate(() => [...document.querySelectorAll("main *")]
      .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1); })
      .slice(0, 3).map((e) => `${e.tagName} ${String((e as HTMLElement).className).slice(0, 80)}`));
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path}: ${wide.join(" | ")}`).toBeLessThanOrEqual(390);
  }
});
