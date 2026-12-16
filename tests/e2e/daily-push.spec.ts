import { test, expect } from "@playwright/test";
import { login } from "./helpers";

// "Push to today": a card pushed from /browse comes first in the daily queue
// until it is reviewed. The test cleans up after itself; FSRS is not touched.
test.describe("push to daily review", () => {
  test("pushed card leads the daily queue; unpush removes it", async ({ page }) => {
    await login(page);
    const all = await page.request.get("/api/review/queue?mode=all").then((r) => r.json());
    const daily = await page.request.get("/api/review/queue").then((r) => r.json());
    const inDaily = new Set(daily.cards.map((c: { card_srs_id: string }) => c.card_srs_id));
    const before = await page.request.get("/api/review/push").then((r) => r.json());
    const target = all.cards.find((c: { card_srs_id: string }) => !inDaily.has(c.card_srs_id) && !before.ids.includes(c.card_srs_id));
    test.skip(!target, "every card is already in today's queue");
    const id = target.card_srs_id as string;
    try {
      expect((await page.request.post("/api/review/push", { data: { card_srs_ids: [id] } })).ok()).toBe(true);
      expect((await page.request.get("/api/review/push").then((r) => r.json())).ids).toContain(id);
      const q = await page.request.get("/api/review/queue").then((r) => r.json());
      const ids = q.cards.map((c: { card_srs_id: string }) => c.card_srs_id);
      const firstNew = ids.findIndex((x: string) => !before.ids.includes(x));
      expect(ids[firstNew]).toBe(id);
      expect(new Set(ids).size, "a card appears twice").toBe(ids.length);
    } finally {
      await page.request.delete("/api/review/push", { data: { card_srs_ids: [id] } });
    }
    const after = await page.request.get("/api/review/queue").then((r) => r.json());
    expect(after.cards.map((c: { card_srs_id: string }) => c.card_srs_id)).not.toContain(id);
  });

  test("bad input is refused", async ({ page }) => {
    await login(page);
    expect((await page.request.post("/api/review/push", { data: { card_srs_ids: ["x; drop"] } })).status()).toBe(400);
  });

  test("list view shows the push buttons", async ({ page }) => {
    await login(page);
    await page.goto("/browse");
    await page.getByRole("button", { name: "רשימה" }).click();
    await expect(page.getByTestId("push-today").first()).toBeVisible();
    await expect(page.getByTestId("push-all-today").or(page.getByTestId("unpush-all-today"))).toBeVisible();
  });
});
