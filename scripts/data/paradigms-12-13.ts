// Grammar tables and translation drills of meetings 12 + 13 (for the grammar drill and the daily review).
import { TABLES } from "./meeting-12"; import { HW12 } from "./hw12-grids"; import { HE12, AR12, HE13, AR13 } from "./drills-12-13";
import { COLLECTIVE, PERSONS, RAH_TABLE, AM_TABLE, AMMAL_TABLE } from "./meeting-13";
type P = { meeting: number; slug: string; data: Record<string, unknown> };
type V = { key: string; he: string; cells: string[] };

const grid = (meeting: number, slug: string, description: string, verbs: V[], persons = PERSONS): P => {
  const full = verbs.filter((v) => v.cells.length === persons.length && v.cells.every(Boolean));
  return { meeting, slug, data: {
    rows: persons.map((person, i) => ({ person, ...Object.fromEntries(full.map((v) => [v.key, v.cells[i]])) })),
    description, translations: Object.fromEntries(full.map((v) => [v.key, `${v.key}, ${v.he}`])),
  } };
};
const drill = (meeting: number, slug: string, source: string, he: string[], ar: string[]): P => ({ meeting, slug, data: {
  type: "translation_drill", dir: "he_to_ar", title: `משפטים לתרגום מעברית לערבית — מפגש ${meeting}`, source, items: he.map((h, i) => ({ num: i + 1, he: h, ar: ar[i] })) } });

/** Present → future: drop the ב' (book p. 205). בַּ→אַ, בִּתְ→תְ, בְּתִ→תִ, מִנְ→נְ, מְנִ→נִ, and for "he / they" בִּ→יִ (יְ before a hollow stem). */
export const future = (present: string[]): string[] => {
  const hollow = present[1].startsWith("בִּתְ");
  return present.map((c, i) => {
    const r = i === 0 ? c.replace(/^בַּ/, "אַ")
      : i === 3 || i === 7 ? c.replace(/^בִּ/, hollow ? "יְ" : "יִ")
      : c.replace(/^בִּתְ/, "תְ").replace(/^בְּתִ/, "תִ").replace(/^מִנְ/, "נְ").replace(/^מְנִ/, "נִ");
    if (r === c) throw new Error(`no future rule for ${c}`);
    return r;
  });
};
const byKey = (k: string) => { const t = TABLES.find((x) => x.key === k) ?? HW12.find((x) => x.key === k); if (!t) throw new Error(k); return t; };
const SAMAH = { key: "סִמֵח", he: "הרשה", cells: RAH_TABLE }, MASAH = { key: "מַסַח", he: "ניקה, ניגב", cells: AM_TABLE };
const USE = ["רַאח", "קַאל", "חַכַּא", "שַכַּא"];
const fut: V[] = USE.map((k) => { const t = byKey(k); return { key: k, he: t.he, cells: future(t.present).map((c) => `רַח ${c}`) }; });
const am: V[] = ["קַאל", "חַכַּא", "שַכַּא"].map((k) => { const t = byKey(k); return { key: k, he: t.he, cells: t.present.map((c) => `עַם ${c}`) }; });
const AMMAL = AMMAL_TABLE.map((c) => c.split(" ")[0]);
const ammal: V[] = ["קַאל", "חַכַּא"].map((k) => { const t = byKey(k); return { key: k, he: t.he, cells: t.present.map((c, i) => `${AMMAL[i]} ${c}`) }; });
const RAIH = ["רַאיֵח", "רַאיֵח", "רַאיְחַה", "רַאיֵח", "רַאיְחַה", "רַאיְחִין", "רַאיְחִין", "רַאיְחִין"];
const neg = (v: V): V => ({ ...v, cells: v.cells.map((c) => `מֻש ${c}`) });
const RULE = "טבלת הספר, והפעלים הנוספים לפי אותו כלל";

export const PARADIGMS: P[] = [
  grid(12, "book12_past", "מהספר, עמ' 190–193 — עבר: פעלים עם א' באמצע ופעלים שמסתיימים ב־א/י", TABLES.map((t) => ({ ...t, cells: t.past }))),
  grid(12, "book12_present", "מהספר, עמ' 190–193 — הווה", TABLES.map((t) => ({ ...t, cells: t.present }))),
  grid(12, "book12_imperative", "מהספר, עמ' 190–193 — ציווי", TABLES.map((t) => ({ ...t, cells: t.imp })), ["אִנְתֶ", "אִנְתִי", "אִנְתוּ"]),
  grid(12, "book12_participle", "מהספר, עמ' 190–193 — בינוני", TABLES.map((t) => ({ ...t, cells: t.part })), ["יחיד", "יחידה", "רבים"]),
  grid(12, "hw12_past", "תרגול אישי מפגש 12 — עבר (עמ' 329–330)", HW12.map((t) => ({ ...t, cells: t.past }))),
  grid(12, "hw12_present", "תרגול אישי מפגש 12 — הווה (עמ' 329–330)", HW12.map((t) => ({ ...t, cells: t.present }))),
  drill(12, "book_translation_p331", "עמ' 202–203 (תרגיל אישי, הפתרון מודפס בעמ' 331–332)", HE12, AR12),
  grid(13, "rah_future", `עתיד: רַח + עתיד בלי ב' (עמ' 205). ${RULE}`, [SAMAH, ...fut]),
  grid(13, "rah_future_neg", `שלילת העתיד: מֻש לפני רַח (עמ' 205). ${RULE}`, [SAMAH, ...fut.slice(0, 2)].map(neg)),
  grid(13, "raih_future", "עתיד עם הבינוני רַאיֵח (אני/אתה/הוא בזכר), עמ' 205", [{ ...SAMAH, cells: RAH_TABLE.map((c, i) => c.replace("רַח", RAIH[i])) }]),
  grid(13, "am_present", `ממש עכשיו: עַם + הווה (עמ' 208). ${RULE}`, [MASAH, ...am]),
  grid(13, "am_present_neg", `שלילה: מֻש לפני עַם (עמ' 208). ${RULE}`, [MASAH].map(neg)),
  grid(13, "ammal_present", `כבר זמן מה: עַמַּאל + כינוי + הווה (עמ' 208). ${RULE}`, [{ ...MASAH, cells: AMMAL_TABLE }, ...ammal]),
  { meeting: 13, slug: "collective_nouns", data: { description: "מהספר, עמ' 204 — קיבוצי (באופן כללי), יחידה אחת, ורבים ספורים (3–10)", rows: COLLECTIVE.map(([he, , collective, unit, counted]) => ({ person: he, collective, unit, counted })) } },
  drill(13, "book_translation_p333", "עמ' 215–216 (תרגיל אישי, הפתרון מודפס בעמ' 333–334)", HE13, AR13),
];
