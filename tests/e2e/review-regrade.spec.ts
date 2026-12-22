import { test, expect } from "@playwright/test";
import { login } from "./helpers";

// Ariel, 1.12: going back (הקודם) to a card already graded lets him change the rating.
// The deck, the grade sync, the grammar table and the events are mocked: nothing is written.

test("← on a graded card shows its rating and a new one replaces it", async ({ page }) => {
  await login(page);
  const sent: { card_srs_id: string; rating: number; reviewed_at: string; replace?: boolean; before?: object }[] = [];
  await page.route("**/api/learning-events", (r) => r.fulfill({ json: { ok: true } }));
  // The daily proverb opens when its request ends, which can be in the middle of the test
  await page.route("**/api/proverbs", (r) => r.fulfill({ status: 500, json: {} }));
  await page.route("**/api/inflection-drill", (r) => r.fulfill({ status: 500, json: {} }));
  await page.route("**/api/mobile/sync", (r) => {
    sent.push(...(r.request().postDataJSON().reviews ?? []));
    return r.fulfill({ json: { results: [] } });
  });
  // The real deck (almost 3MB) is read once: a sync that waits for it holds the next grade back
  const deck = await page.request.get("/api/mobile/deck").then((r) => r.json());
  await page.route("**/api/mobile/deck", async (route) => {
    const cards = deck.cards.slice(0, 4).map((c: { srs: object }) => ({
      ...c,
      srs: { ...c.srs, due: new Date(Date.now() - 3600_000).toISOString(), state: 2, last_review: new Date(Date.now() - 5 * 86_400_000).toISOString() },
    }));
    await route.fulfill({ json: { ...deck, cards, reviews: [] } });
  });
  await page.goto("/review");
  const tip = page.getByRole("dialog").getByRole("button", { name: "סגור" });
  await expect(page.locator(".tile.card")).toBeVisible({ timeout: 30_000 });
  if (await tip.isVisible().catch(() => false)) await tip.click();

  await page.getByRole("button", { name: "הצג תשובה" }).click();
  await page.getByRole("button", { name: "טוב", exact: true }).click();
  await expect.poll(() => sent.length, { timeout: 10_000 }).toBeGreaterThan(0);
  const first = sent[0];
  expect(first.rating).toBe(3);

  await page.getByRole("button", { name: "הקודם" }).click();
  await expect(page.getByTestId("peek-rating")).toContainText("דירגת: טוב");
  const regrade = page.getByTestId("regrade");
  await expect(regrade.getByRole("button", { name: "טוב", exact: true })).toBeDisabled();
  await regrade.getByRole("button", { name: "שוב", exact: true }).click();

  // Back in the queue; the correction goes up with the original time and the state before it
  await expect(page.getByTestId("regrade")).toHaveCount(0);
  await expect.poll(() => sent.find((s) => s.replace), { timeout: 10_000 }).toBeTruthy();
  const fix = sent.find((s) => s.replace)!;
  expect(fix).toMatchObject({ card_srs_id: first.card_srs_id, rating: 1, reviewed_at: first.reviewed_at });
  expect(fix.before).toMatchObject({ state: 2 });

  // Going back again shows the new rating
  await page.getByRole("button", { name: "הקודם" }).first().click();
  await expect(page.getByTestId("peek-rating")).toContainText("דירגת: שוב");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("the server accepts a correction of a card's latest grade (dry run, nothing written)", async ({ page }) => {
  await login(page);
  const deck = await (await page.request.get("/api/mobile/deck")).json();
  type R = { card_srs_id: string; rating: number; reviewed_at: string };
  const byCard = new Map<string, { srs: { last_review: string | null } }>(deck.cards.map((c: { card_srs_id: string }) => [c.card_srs_id, c]));
  const latest = (deck.reviews as R[]).find((r) => {
    const c = byCard.get(r.card_srs_id);
    return c?.srs.last_review && new Date(c.srs.last_review).getTime() === new Date(r.reviewed_at).getTime();
  });
  test.skip(!latest, "no card whose latest review is in the deck");
  const card = byCard.get(latest!.card_srs_id) as { srs: object };
  const other = latest!.rating === 1 ? 3 : 1;
  const send = (rating: number, reviewed_at: string) =>
    page.request.post("/api/mobile/sync", {
      data: { dry_run: true, reviews: [{ card_srs_id: latest!.card_srs_id, rating, reviewed_at, replace: true, before: card.srs }] },
    });
  const ok = await (await send(other, latest!.reviewed_at)).json();
  expect(ok.results[0].outcome).toBe("replaced");
  // The same rating again is a re-send
  const dup = await (await send(latest!.rating, latest!.reviewed_at)).json();
  expect(dup.results[0].outcome).toBe("duplicate");
  // An earlier time than the card's latest review is stale
  const old = new Date(new Date(latest!.reviewed_at).getTime() - 60_000).toISOString();
  const stale = await (await send(other, old)).json();
  expect(stale.results[0].outcome).toBe("stale");
});
