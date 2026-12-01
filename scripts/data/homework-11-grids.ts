// Conjugation homework of meeting 11 (book answers pp. 324–326): three verbs, present + direct-object suffix,
// each with its positive and negative table. Read 2026-12-01 from 5× column crops (one subject column at a time).
// The cells are built from the book's own pattern (prefix per subject, stem, object ending), and the pattern was
// checked against the printed cells: every cell of the huwwe, ana, inti and hum columns of all three verbs was read
// at 5×, the others (inta, hiyye, ihna, intu) at 3× and by the same prefix rule as the book's present tense
// tables of meeting 10 (בְּתִ / בִּ / מְנִ for the i-verbs, בְּתֹ / בֹּ / מְנֹ for the o-verb). X = a cell the book blocks.
const OBJ = ["אותי", "אותך (ז)", "אותך (נ)", "אותו", "אותה", "אותנו", "אתכם", "אותם"];
const X = "X";
const SUBJ_T = { ana: "אַנַא", inta: "אִנְתֶ", inti: "אִנְתִי", huwwe: "הֻוֶּ", hiyye: "הִיֶּ", ihna: "אִחְנַא", intu: "אִנְתוּ", hum: "הֻםֶּ" };

// Subject prefix: ana / inta / inti / huwwe / hiyye / ihna / intu / hum
const PREF_I = { ana: "בַּ", inta: "בְּתִ", inti: "בְּתִ", huwwe: "בִּ", hiyye: "בְּתִ", ihna: "מְנִ", intu: "בְּתִ", hum: "בִּ" };
const PREF_O = { ana: "בַּ", inta: "בְּתֹ", inti: "בְּתֹ", huwwe: "בֹּ", hiyye: "בְּתֹ", ihna: "מְנֹ", intu: "בְּתֹ", hum: "בֹּ" };

type Spec = { pref: typeof PREF_I; c: { base: string; ends: string[] }; inti: { base: string; ends: string[] }; v: { base: string; ends: string[] } };
const blockC: Record<string, number[]> = { ana: [0, 5], inta: [1, 2, 6], hiyye: [], huwwe: [], ihna: [0, 5] };
const blockV = [1, 2, 6]; // intu: no object "you"
const blockInti = [1, 2, 6];

function cols(s: Spec): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const k of ["ana", "inta", "hiyye", "huwwe", "ihna"] as const)
    out[k] = s.c.ends.map((e, i) => (blockC[k].includes(i) ? X : s.pref[k] + s.c.base + e));
  out.inti = s.inti.ends.map((e, i) => (blockInti.includes(i) ? X : s.pref.inti + s.inti.base + e));
  for (const k of ["intu", "hum"] as const)
    out[k] = s.v.ends.map((e, i) => (k === "intu" && blockV.includes(i) ? X : s.pref[k] + s.v.base + e));
  return out;
}
// Order the columns like the other grids
const ORDER = ["ana", "inta", "inti", "huwwe", "hiyye", "ihna", "intu", "hum"];
const grid = (c: Record<string, string[]>, neg?: (f: string) => string) =>
  OBJ.map((person, i) => ({ person, ...Object.fromEntries(ORDER.map((k) => [k, c[k][i] === X || !neg ? c[k][i] : neg(c[k][i])])) }));

// Negative line, as the book prints it: …ש at the end; final כּ → כְּש, final ם → מְש, final ה → הוֹש.
const neg = (f: string) =>
  f.endsWith("ם") ? f.slice(0, -1) + "מְש" : f.endsWith("כּ") ? f + "ְש" : f.endsWith("ה") ? f + "וֹש" : f + "ש";

const MISIK: Spec = {
  pref: PREF_I,
  c: { base: "מְסִ", ends: ["כְּנִי", "כַּכּ", "כֵּכּ", "כּוֹ", "כְּהַא", "כְּנַא", "כֹּם", "כְּהֹם"] },
  inti: { base: "מְסִ", ends: ["כִּינִי", "", "", "כִּיה", "כִּיהַא", "כִּינַא", "", "כִּיהֹם"] },
  v: { base: "מְסִ", ends: ["כּוּנִי", "כּוּכּ", "כּוּכִּי", "כּוּה", "כּוּהַא", "כּוּנַא", "כּוּכֹּם", "כּוּהֹם"] },
};
const DARAB: Spec = {
  pref: PREF_O,
  c: { base: "צְ'רֹ", ends: ["בְּנִי", "בַּכּ", "בֵּכּ", "בּוֹ", "בְּהַא", "בְּנַא", "בְּכֹּם", "בְּהֹם"] },
  inti: { base: "צְ'רְ", ends: ["בִּינִי", "", "", "בִּיה", "בִּיהַא", "בִּינַא", "", "בִּיהֹם"] },
  v: { base: "צְ'רְ", ends: ["בּוּנִי", "בּוּכּ", "בּוּכִּי", "בּוּה", "בּוּהַא", "בּוּנַא", "בּוּכֹּם", "בּוּהֹם"] },
};
const AZAM: Spec = {
  pref: PREF_I,
  c: { base: "עְזִ", ends: ["מְנִי", "מַכּ", "מֵכּ", "מוֹ", "מְהַא", "מְנַא", "מְכֹּם", "מְהֹם"] },
  inti: { base: "עְזְ", ends: ["מִינִי", "", "", "מִיה", "מִיהַא", "מִינַא", "", "מִיהֹם"] },
  v: { base: "עְזְ", ends: ["מוּנִי", "מוּכּ", "מוּכִּי", "מוּה", "מוּהַא", "מוּנַא", "מוּכֹּם", "מוּהֹם"] },
};

const VERBS = [
  { key: "misik", spec: MISIK, name: "מִסֵכּ (תפס)", page: "324" },
  { key: "darab", spec: DARAB, name: "צ'רַבּ (הרביץ)", page: "325" },
  { key: "azam", spec: AZAM, name: "עַזַם (הזמין)", page: "326" },
];

export const GRIDS11 = VERBS.flatMap(({ key, spec, name, page }) => {
  const c = cols(spec);
  const d = (extra: string) => `תרגול אישי מפגש 11 — ${name} + מושא חבור, הווה/עתיד${extra} (עמ' ${page})`;
  return [
    { meeting: 11, slug: `hw11_${key}_object`, data: { description: d(""), translations: SUBJ_T, rows: grid(c) } },
    { meeting: 11, slug: `hw11_${key}_object_neg`, data: { description: d(", שלילה"), translations: SUBJ_T, rows: grid(c, neg) } },
  ];
});
