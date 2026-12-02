/**
 * Which forms a card has. The risk is "x / y" cards that are synonyms or past / present:
 * asking for their "feminine" would be teaching nonsense.
 *
 * Run: npx tsx tests/unit/card-form.test.ts
 */
import assert from "node:assert";
import { formsOf, pickForm } from "../../lib/card-form";

const f = (translit_nikud: string, hebrew_meaning: string, plural_form: string | null = null, item_type = "word") =>
  formsOf({ translit_nikud, hebrew_meaning, plural_form, item_type }).map((x) => [x.kind, x.translit, x.hebrew]);

assert.deepEqual(f("סֻאַאל", "שאלה", "אַסְאִלֵה, סֻאַאלַאת"), [["pl", "אַסְאִלֵה", "שאלה"]]);
assert.deepEqual(f("פַאיֵז / פַאיְזֵה / פַאיְזִין", "מנצח / מנצחת / מנצחים"), [
  ["m", "פַאיֵז", "מנצח"], ["f", "פַאיְזֵה", "מנצחת"], ["pl", "פַאיְזִין", "מנצחים"]]);
assert.deepEqual(f("אַחְמַר · חַמְרַא · חֻמֹר", "אדום (ז · נ · ר)").map((x) => x[0]), ["m", "f", "pl"]);
assert.deepEqual(f("מַרַּה / מַרַּאת", "פעם / פעמים", "מַרַּאת"), [["pl", "מַרַּאת", "פעמים"]]);
assert.deepEqual(f("אֻסְתַאד' / אֻסְתַאד'ֵה", "מורה, מר (זכר / נקבה)", "אַסַאתִדֵ'ה").map((x) => x[0]), ["m", "f", "pl"]);
assert.deepEqual(f("גְ'דִיד", "חדש", "גְ'דַאד, גֻ'דֻד. נקבה: גְ'דִידֵה").map((x) => x[1]), ["גְ'דִידֵה", "גְ'דַאד"]);
// Not forms
assert.deepEqual(f("פַתַח / יִפְתַח", "פתח (עבר / הווה)"), []);
assert.deepEqual(f("חַ'זַאן / חַ'זַאנֵה", "ארון / כספת"), []);
assert.deepEqual(f("לִסַּה / לִסַּא", "עדיין"), []);
assert.deepEqual(f("מִשׁ / מֻשׁ", "לא", "—"), []);
assert.deepEqual(f("סֻאַאל", "שאלה", "אַסְאִלֵה", "sentence"), []);

const card = (id: string, state: number, reps: number) =>
  ({ card_srs_id: id, translit_nikud: "סֻאַאל", hebrew_meaning: "שאלה", plural_form: "אַסְאִלֵה", item_type: "word", srs: { state, reps } }) as Parameters<typeof pickForm>[0];
for (const state of [0, 1, 3]) assert.equal(pickForm(card("a", state, 4)).kind, "base");
assert.deepEqual(pickForm(card("a", 2, 4)), pickForm(card("a", 2, 4)));
let plural = 0;
for (let i = 0; i < 1000; i++) if (pickForm(card(`card-${i}`, 2, 3)).kind === "pl") plural++;
assert.ok(plural > 400 && plural < 600, `plural ${plural}/1000`);
console.log("✅ card-form");
