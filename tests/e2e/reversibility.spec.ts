/**
 * Reversibility guard for the /practice section (picture game + letter drill).
 *
 * The drills MUST NOT write to card_srs, review_log, or cards.self_score.
 * This test snapshots those tables before and after running both drills end-to-end,
 * and asserts the state is byte-for-byte unchanged.
 *
 * Run it now (before the features exist) to establish the baseline. It passes because
 * the endpoints don't exist yet (no writes can happen). Once the features ship, run it
 * again — if it still passes, the constraint holds. If it fails, a write snuck in.
 *
 * Rollback reminder (from migration comments):
 *   drop table allograph_srs, picture_attempts;
 *   alter table picture_hotzones drop column card_id;
 */

import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
import { login } from "./helpers";

dotenv.config({ path: ".env.local" });

const SUPABASE_URL = process.env.SUPABASE_URL!;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

function adminClient() {
  return createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false },
    realtime: { transport: class {} as any },
  });
}

interface DbSnapshot {
  cardSrsCount: number;
  reviewLogCount: number;
  selfScoreHash: string; // sorted CSV of "id:score" for all non-null self_scores
}

async function snapshot(): Promise<DbSnapshot> {
  const sb = adminClient();

  const [{ count: cardSrsCount }, { count: reviewLogCount }, { data: selfScores }] =
    await Promise.all([
      sb.from("card_srs").select("*", { count: "exact", head: true }),
      sb.from("review_log").select("*", { count: "exact", head: true }),
      sb.from("cards").select("id, self_score").not("self_score", "is", null).order("id"),
    ]);

  const selfScoreHash = (selfScores ?? [])
    .map((r) => `${r.id}:${r.self_score}`)
    .join(",");

  return {
    cardSrsCount: cardSrsCount ?? 0,
    reviewLogCount: reviewLogCount ?? 0,
    selfScoreHash,
  };
}

function assertUnchanged(before: DbSnapshot, after: DbSnapshot) {
  expect(after.cardSrsCount, "card_srs row count changed — drill wrote to FSRS").toBe(
    before.cardSrsCount
  );
  expect(after.reviewLogCount, "review_log row count changed — drill wrote to FSRS").toBe(
    before.reviewLogCount
  );
  expect(after.selfScoreHash, "cards.self_score changed — drill wrote a self_score").toBe(
    before.selfScoreHash
  );
}

test.describe("reversibility — drills must not write to FSRS or self_score", () => {
  test("picture game session leaves FSRS tables unchanged", async ({ page }) => {
    const before = await snapshot();

    await login(page);

    // Navigate to the first available picture scene (may not exist yet)
    const resp = await page.request.get("/api/picture-scenes");
    if (resp.ok()) {
      const { scenes } = await resp.json();
      if (scenes?.length > 0) {
        const sceneId = scenes[0].id;
        await page.goto(`/picture-game/${sceneId}`);
        await page.waitForLoadState("networkidle");

        // If the "done" button exists, click through
        const doneBtn = page.getByRole("button", { name: /סיימתי/ });
        if (await doneBtn.isVisible({ timeout: 2_000 }).catch(() => false)) {
          await doneBtn.click();
          await page.waitForLoadState("networkidle");
          // Submit with no misses
          const submitBtn = page.getByRole("button", { name: /שמור|סיום/ });
          if (await submitBtn.isVisible({ timeout: 2_000 }).catch(() => false)) {
            await submitBtn.click();
            await page.waitForLoadState("networkidle");
          }
        }
      }
    }

    const after = await snapshot();
    assertUnchanged(before, after);
  });

  test("letters session leaves FSRS tables unchanged", async ({ page }) => {
    const before = await snapshot();

    await login(page);

    // Hit the letters queue endpoint (may not exist yet — that's fine)
    const queueResp = await page.request.get("/api/letters/queue");
    if (queueResp.ok()) {
      const { words } = await queueResp.json();
      if (words?.length > 0) {
        await page.goto("/letters");
        await page.waitForLoadState("networkidle");

        // Submit the first word with no taps (all "Good")
        const submitBtn = page.getByRole("button", { name: /הבא|שלח/ });
        if (await submitBtn.isVisible({ timeout: 2_000 }).catch(() => false)) {
          await submitBtn.click();
          await page.waitForLoadState("networkidle");
        }
      }
    }

    const after = await snapshot();
    assertUnchanged(before, after);
  });

  test("forms round session leaves FSRS tables unchanged", async ({ page }) => {
    const before = await snapshot();

    await login(page);
    // Real words from the real API; only the event log is caught, so a test
    // never puts answers into the A/B data
    let answers = 0;
    await page.route("**/api/learning-events", (r) => {
      if (r.request().postDataJSON().event === "forms_answer") answers++;
      return r.fulfill({ json: { ok: true } });
    });
    await page.goto("/forms");

    const reveal = page.getByRole("button", { name: "הצג תשובה" });
    await expect(reveal).toBeVisible({ timeout: 30_000 });
    for (const grade of ["ידעתי", "לא ידעתי"]) {
      await reveal.click();
      await page.getByRole("button", { name: grade, exact: true }).click();
    }
    await expect.poll(() => answers).toBe(2);

    const after = await snapshot();
    assertUnchanged(before, after);
  });

  test("daily review with the grammar table leaves FSRS tables as the review alone would", async ({ page }) => {
    const before = await snapshot();

    await login(page);
    // The grades themselves are caught (they are the review's own business, covered elsewhere):
    // what is checked here is that the table adds no write of its own.
    const events: string[] = [];
    await page.route("**/api/learning-events", (r) => {
      events.push(r.request().postDataJSON().event);
      return r.fulfill({ json: { ok: true } });
    });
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
      const cards = deck.cards.slice(0, 6).filter((c: { card_srs_id: string }) => !graded.has(c.card_srs_id)).map((c: { srs: object }) => ({ ...c, srs: { ...c.srs, due: new Date(Date.now() - 3600_000).toISOString(), state: 2 } }));
      await route.fulfill({ response: res, json: { ...deck, cards, reviews } });
    });
    await page.route("**/api/inflection-drill", (r) =>
      r.fulfill({ json: { sets: [{ id: "paradigm:t:m", source: "paradigm", group: "מפגש 11", title: "בדיקה", subtitle: null, slots: [{ person: "אנא", answer: "א" }, { person: "אנת", answer: "ב" }, { person: "הו", answer: "ג" }] }], total: 1, current_meeting: 11, practiced: {} } }),
    );
    await page.goto("/review");
    const tip = page.getByRole("dialog").getByRole("button", { name: "סגור" });
    if (await tip.isVisible().catch(() => false)) await tip.click();
    await expect(page.locator(".tile.card")).toBeVisible({ timeout: 30_000 });
    for (let i = 0; i < 3; i++) {
      await page.getByRole("dialog").getByRole("button", { name: "סגור" }).click({ timeout: 500 }).catch(() => {});
      await page.getByRole("button", { name: "הצג תשובה" }).click();
      await page.getByRole("button", { name: "טוב", exact: true }).click();
      await page.waitForTimeout(400);
    }
    await expect(page.getByTestId("grammar-in-review")).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "סגור" }).click({ timeout: 1000 }).catch(() => {});
    await page.getByTestId("grammar-skip").click();
    await expect.poll(() => events).toContain("grammar_table_skipped");
    await page.unrouteAll({ behavior: "ignoreErrors" });

    const after = await snapshot();
    assertUnchanged(before, after);
  });
});
