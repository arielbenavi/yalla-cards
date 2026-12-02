import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test("the daily proverbs leave out what Ariel hid, and keep the rest", async ({ page }) => {
  await login(page);
  const { items } = await (await page.request.get("/api/proverbs")).json();
  const he = items.map((i: { he: string }) => i.he);
  expect(he).not.toContain("השבח לאל");
  expect(he).not.toContain("פתגם / פתגמים");
  expect(he.filter((h: string) => h.includes("אתה צודק"))).toHaveLength(1); // חקכ עלי + אלחק מעכ, one item
  expect(he).toContain("השלום לפני הדיבורים");
});
