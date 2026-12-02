import { test, expect } from "@playwright/test";
import { login } from "./helpers";
import playlists from "../../lib/playlists.json";

// Ariel, 1.12: whole series, and the app offers to continue where he stopped.
// Progress is mocked: nothing is written to content_progress.
const HIVE = "PL1QztFTkh_ccaqJtjeG4dqoLH3u4IRSun"; // יאללה נח'טט'הא 2 (הכוורת)
const eps = (playlists as Record<string, { name: string; url: string }[]>)[HIVE];

test("a series shows all its episodes, not the 15 of the RSS feed", async ({ page }) => {
  await login(page);
  const res = await (await page.request.get(`/api/content/playlist?id=${HIVE}`)).json();
  expect(res.videos.length).toBeGreaterThan(15);
  expect(res.videos.length).toBe(eps.length);
});

test("תכנים offers the next episode of the series last watched", async ({ page }) => {
  await login(page);
  const at = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
  // Episode 0 finished most recently, episode 1 also finished earlier → the offer is episode 2
  const progress = {
    [eps[0].url]: { sec: 600, dur: 600, at: at(5) },
    [eps[1].url]: { sec: 600, dur: 600, at: at(60) },
  };
  await page.route("**/api/content/progress", (r) =>
    r.request().method() === "GET" ? r.fulfill({ json: { progress } }) : r.fulfill({ json: { ok: true } })
  );
  await page.goto("/content");
  const box = page.getByTestId("continue-series");
  await expect(box).toBeVisible({ timeout: 15_000 });
  await expect(box).toContainText("הכוורת");
  await expect(box).toContainText(eps[2].name.trim().slice(0, 20));
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("an unfinished episode is offered itself", async ({ page }) => {
  await login(page);
  const progress = { [eps[3].url]: { sec: 100, dur: 600, at: new Date().toISOString() } };
  await page.route("**/api/content/progress", (r) =>
    r.request().method() === "GET" ? r.fulfill({ json: { progress } }) : r.fulfill({ json: { ok: true } })
  );
  await page.goto("/content");
  await expect(page.getByTestId("continue-series")).toContainText(eps[3].name.trim().slice(0, 20), { timeout: 15_000 });
  await page.unrouteAll({ behavior: "ignoreErrors" });
});
