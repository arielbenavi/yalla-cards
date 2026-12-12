import { test, expect } from "@playwright/test";
import { login } from "./helpers";

// The פיד tab: posts show in Arabic only, a post can reveal its transliteration and Hebrew,
// and a tapped word shows its meaning and grows into a phrase. Adds no card.
test("feed: Arabic first, reveal layers, tap a word into a phrase", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 760 });
  await login(page);
  await page.goto("/feed");

  const post = page.getByTestId("feed-post").filter({ has: page.locator(".watch-ar") }).first();
  await expect(post).toBeVisible({ timeout: 15000 });
  await expect(post.locator(".watch-ar")).toBeVisible();
  await expect(post.locator(".watch-translit")).toHaveCount(0);
  await expect(post.locator(".watch-he")).toHaveCount(0);

  await post.getByRole("button", { name: "תעתיק" }).click();
  await expect(post.locator(".watch-translit")).toBeVisible();
  await post.getByRole("button", { name: "עברית" }).click();
  await expect(post.locator(".watch-he")).not.toBeEmpty();

  await post.locator(".watch-ar .word-tap").first().click();
  await expect(page.getByTestId("word-gloss")).not.toBeEmpty();
  await page.getByRole("button", { name: "+ המילה הבאה" }).click();
  await expect(page.getByTestId("phrase-sheet")).toBeVisible();
  await expect(page.getByTestId("phrase-meaning")).not.toHaveValue("");
  expect(errors).toEqual([]);
});

// Videos from the WhatsApp group: our own clip plays in the post and marks the words of the line
// being spoken; a reel shows in its own player with its Hebrew description.
test("feed: a clip marks the spoken line, a reel shows embedded", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 760 });
  await login(page);
  await page.goto("/feed");

  const clip = page.getByTestId("feed-post").filter({ has: page.getByTestId("feed-video") }).first();
  await expect(clip).toBeVisible({ timeout: 15000 });
  await expect(clip.locator(".watch-ar .word-tap.now")).toHaveCount(0);
  // Playwright's Chromium can't decode H.264, so the test sets the playback time itself
  await clip.getByTestId("feed-video").evaluate((v: HTMLVideoElement) => {
    Object.defineProperty(v, "currentTime", { get: () => 1, configurable: true });
    v.dispatchEvent(new Event("timeupdate"));
  });
  await expect(clip.locator(".watch-ar .word-tap.now").first()).toBeVisible({ timeout: 10000 });
  await expect(clip.getByRole("link", { name: "כתוביות שורה־שורה" })).toHaveAttribute("href", /^\/watch\/wa-/);

  const reel = page.getByTestId("feed-post").filter({ has: page.getByTestId("feed-embed") }).first();
  await expect(reel.getByTestId("feed-embed")).toHaveAttribute("src", /(instagram|facebook)\.com/);
  await expect(reel.locator(".watch-he")).not.toBeEmpty();
  await expect(reel.locator(".watch-ar")).toHaveCount(0);
  expect(errors).toEqual([]);
});
