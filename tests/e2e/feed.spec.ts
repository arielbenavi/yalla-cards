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

// Videos from the WhatsApp group: our own clip plays clean; "כתוביות" shows the line spoken now, and it
// follows playback. A reel shows in its own player with its Hebrew description.
test("feed: a clip shows its line only with subtitles on, a reel shows embedded", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 760 });
  await login(page);
  await page.goto("/feed");

  const clip = page.getByTestId("feed-post").filter({ has: page.getByTestId("feed-video") }).first();
  await expect(clip).toBeVisible({ timeout: 15000 });
  await expect(clip.locator(".watch-ar, .watch-translit, .watch-he")).toHaveCount(0);
  await expect(clip.getByRole("button", { name: "תעתיק" })).toHaveCount(0);

  await clip.getByRole("button", { name: "כתוביות" }).click();
  const first = await clip.locator(".watch-ar").innerText();
  expect(first.length).toBeGreaterThan(0);
  // Playwright's Chromium can't decode H.264, so the test sets the playback time itself
  const seek = (t: number) => clip.getByTestId("feed-video").evaluate((v: HTMLVideoElement, t) => {
    Object.defineProperty(v, "currentTime", { get: () => t, configurable: true });
    v.dispatchEvent(new Event("timeupdate"));
  }, t);
  await seek(9);
  await expect(clip.locator(".watch-ar")).not.toHaveText(first);
  await clip.getByRole("button", { name: "עברית" }).click();
  await expect(clip.locator(".watch-he")).not.toBeEmpty();
  await clip.getByRole("button", { name: "כתוביות" }).click();
  await expect(clip.locator(".watch-ar, .watch-he")).toHaveCount(0);
  await expect(clip.getByRole("link", { name: "לעמוד הצפייה" })).toHaveAttribute("href", /^\/watch\/wa-/);

  const reel = page.getByTestId("feed-post").filter({ has: page.getByTestId("feed-embed") }).first();
  await expect(reel.getByTestId("feed-embed")).toHaveAttribute("src", /(instagram|facebook)\.com/);
  await expect(reel.locator(".feed-caption")).not.toBeEmpty();
  await expect(reel.locator(".watch-ar")).toHaveCount(0);
  expect(errors).toEqual([]);
});
