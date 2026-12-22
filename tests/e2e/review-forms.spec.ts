import { test, expect } from "@playwright/test";
import { login } from "./helpers";
import { pickForm } from "../../lib/card-form";
import type { DeckCard } from "../../lib/daily-queue";

// Ariel, 2.12: a known word comes back at random as masculine, feminine or plural.
// The deck, the sync and the events are mocked: nothing is written.
const word = (reps: number): DeckCard => ({
  card_srs_id: "00000000-0000-4000-8000-000000000001", card_id: "00000000-0000-4000-8000-000000000002", direction: "he_to_ar",
  hebrew_meaning: "מנצח / מנצחת / מנצחים", translit_nikud: "פַאיֵז / פַאיְזֵה / פַאיְזִין", arabic_script: "فايز / فايزة / فايزين",
  item_type: "word", notes: null, plural_form: null, clip_path: null, audio_start_sec: null, audio_end_sec: null, lesson_date: "",
  srs: { due: new Date(Date.now() - 3600_000).toISOString(), stability: 20, difficulty: 5, elapsed_days: 5, scheduled_days: 5, learning_steps: 0, reps, lapses: 0, state: 2, last_review: new Date(Date.now() - 5 * 86_400_000).toISOString() },
});

for (const [kind, label, he, tr] of [["f", "נקבה", "מנצחת", "פַאיְזֵה"], ["pl", "רבים", "מנצחים", "פַאיְזִין"]] as const) {
  test(`the review asks a known word as ${kind}, and the grade is the card's own`, async ({ page }) => {
    const card = Array.from({ length: 60 }, (_, i) => word(i + 1)).find((c) => pickForm(c).kind === kind)!;
    await login(page);
    const sent: { card_srs_id: string; rating: number }[] = [];
    const events: { event: string; meta?: object }[] = [];
    await page.route("**/api/learning-events", (r) => { events.push(r.request().postDataJSON()); return r.fulfill({ json: { ok: true } }); });
    await page.route("**/api/inflection-drill", (r) => r.fulfill({ status: 500, json: {} }));
    // The daily proverb opens when its request ends, and would cover the buttons
    await page.route("**/api/proverbs", (r) => r.fulfill({ status: 500, json: {} }));
    await page.route("**/api/mobile/sync", (r) => { sent.push(...(r.request().postDataJSON().reviews ?? [])); return r.fulfill({ json: { results: [] } }); });
    await page.route("**/api/mobile/deck", (r) => r.fulfill({ json: { generated_at: new Date().toISOString(), cards: [card], reviews: [], audio: {} } }));
    await page.goto("/review");
    await expect(page.locator(".tile.card")).toBeVisible({ timeout: 30_000 });
    const tip = page.getByRole("dialog").getByRole("button", { name: "סגור" });
    if (await tip.isVisible().catch(() => false)) await tip.click();
    await expect(page.getByTestId("card-form")).toHaveText(label);
    await expect(page.locator(".prompt")).toHaveText(he);
    await page.getByRole("button", { name: "הצג תשובה" }).click();
    await expect(page.locator(".answer-main")).toHaveText(tr);
    await expect(page.getByTestId("card-base")).toContainText("פַאיֵז / פַאיְזֵה / פַאיְזִין");
    await page.getByRole("button", { name: "טוב", exact: true }).click();
    await expect.poll(() => sent[0]).toMatchObject({ card_srs_id: card.card_srs_id, rating: 3 });
    expect(events.find((e) => e.event === "card_form_graded")?.meta).toMatchObject({ form: kind, rating: 3 });
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });
}
