import { test, expect, type Page } from "@playwright/test";
import { login } from "./helpers";

// docs/grammar-in-review.md: one grammar table about the middle of the daily review.
// Everything is mocked: the deck (6 due cards), the table, the grade sync and the events,
// so the test writes nothing to the database.

const TABLE = {
  id: "paradigm:test:masculine",
  source: "paradigm",
  group: "מפגש 11",
  title: "טבלת בדיקה",
  subtitle: "תיאור",
  slots: [
    { person: "אנא", answer: "אַלְפַא" },
    { person: "אנת", answer: "בֵּיתַא" },
    { person: "הו", answer: "גִ'ימַא" },
  ],
};

type Logged = { event: string; meta: Record<string, unknown> };

async function setup(page: Page, withTable = true) {
  const logged: Logged[] = [];
  await page.route("**/api/learning-events", (r) => {
    logged.push(r.request().postDataJSON());
    return r.fulfill({ json: { ok: true } });
  });
  // A graded card leaves the mocked deck, as it would once the server had scheduled it
  const graded = new Set<string>();
  const reviews: object[] = [];
  await page.route("**/api/mobile/sync", (r) => {
    for (const x of r.request().postDataJSON().reviews ?? []) {
      graded.add(x.card_srs_id);
      reviews.push({ ...x, state: 2 });
    }
    return r.fulfill({ json: { ok: true } });
  });
  await page.route("**/api/mobile/deck", async (route) => {
    const res = await route.fetch();
    const deck = await res.json();
    const cards = deck.cards.slice(0, 6).filter((c: { card_srs_id: string }) => !graded.has(c.card_srs_id)).map((c: { srs: object }) => ({
      ...c,
      srs: { ...c.srs, due: new Date(Date.now() - 3600_000).toISOString(), state: 2 },
    }));
    await route.fulfill({ response: res, json: { ...deck, cards, reviews } });
  });
  await page.route("**/api/inflection-drill", (r) =>
    withTable
      ? r.fulfill({ json: { sets: [TABLE], total: 1, current_meeting: 11, practiced: {} } })
      : r.fulfill({ status: 500, json: {} }),
  );
  return logged;
}

async function gradeOne(page: Page) {
  await page.getByRole("dialog").getByRole("button", { name: "סגור" }).click({ timeout: 500 }).catch(() => {});
  await page.getByRole("button", { name: "הצג תשובה" }).click();
  await page.getByRole("button", { name: "טוב", exact: true }).click();
}

async function untilTable(page: Page, withTable = true) {
  const tip = page.getByRole("dialog").getByRole("button", { name: "סגור" });
  if (await tip.isVisible().catch(() => false)) await tip.click();
  await expect(page.locator(".tile.card")).toBeVisible({ timeout: 30_000 });
  // The table is cached when the review loads; on a cold dev server that can take a moment
  if (withTable) await expect.poll(() => page.evaluate(() => localStorage.getItem("yc-grammar-v1")), { timeout: 30_000 }).not.toBeNull();
  await page.waitForTimeout(300);
  for (let i = 0; i < 3; i++) {
    await gradeOne(page);
    await page.waitForTimeout(400);
  }
}

test("after card 3 the table appears, finishing it continues the review", async ({ page }) => {
  await login(page);
  const logged = await setup(page);
  await page.goto("/review");
  await untilTable(page);

  const board = page.getByTestId("grammar-in-review");
  await expect(board).toBeVisible();
  await expect(board).toContainText("תרגיל דקדוק");
  for (const s of TABLE.slots) {
    await board.getByRole("button", { name: s.answer, exact: true }).click();
    await board.locator("button", { hasText: s.person }).click();
  }
  await page.getByRole("dialog").getByRole("button", { name: "סגור" }).click({ timeout: 1000 }).catch(() => {});
  await page.getByTestId("grammar-continue").click();
  await expect(board).toHaveCount(0);
  await expect(page.locator(".tile.card")).toBeVisible();

  expect(logged.map((l) => l.event)).toEqual(expect.arrayContaining(["grammar_table_shown", "grammar_table_done"]));
  const done = logged.find((l) => l.event === "grammar_table_done")!;
  expect(done.meta).toMatchObject({ paradigm: TABLE.id, right: 3, total: 3 });
  expect(logged.find((l) => l.event === "grammar_table_shown")!.meta).toMatchObject({ paradigm: TABLE.id, position: 3 });
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("דלג skips the table and the review goes on", async ({ page }) => {
  await login(page);
  const logged = await setup(page);
  await page.goto("/review");
  await untilTable(page);

  await page.getByRole("dialog").getByRole("button", { name: "סגור" }).click({ timeout: 1000 }).catch(() => {});
  await page.getByTestId("grammar-skip").click();
  await expect(page.getByTestId("grammar-in-review")).toHaveCount(0);
  await expect(page.locator(".tile.card")).toBeVisible();
  expect(logged.map((l) => l.event)).toContain("grammar_table_skipped");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("with no table available the review shows nothing extra", async ({ page }) => {
  await login(page);
  await page.addInitScript(() => localStorage.removeItem("yc-grammar-v1"));
  await setup(page, false);
  await page.goto("/review");
  await untilTable(page, false);
  await expect(page.getByTestId("grammar-in-review")).toHaveCount(0);
  await expect(page.locator(".tile.card")).toBeVisible();
  await page.unrouteAll({ behavior: "ignoreErrors" });
});
