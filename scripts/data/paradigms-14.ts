// Grammar tables and translation drills of meeting 14 (book pp. 217–225, 335–337).
import { PERSONS } from "./meeting-13";
import { BIDDI, LAZEM, PRACTICE, type S } from "./meeting-14-sentences";
type P = { meeting: number; slug: string; data: Record<string, unknown> };
type V = { key: string; he: string; cells: string[] };

const grid = (slug: string, description: string, verbs: V[]): P => ({ meeting: 14, slug, data: {
  rows: PERSONS.map((person, i) => ({ person, ...Object.fromEntries(verbs.map((v) => [v.key, v.cells[i]])) })),
  description, translations: Object.fromEntries(verbs.map((v) => [v.key, `${v.key}, ${v.he}`])),
} });
const drill = (slug: string, title: string, source: string, rows: S[]): P => ({ meeting: 14, slug, data: {
  type: "translation_drill", dir: "he_to_ar", title, source, items: rows.map(([ar, , he], i) => ({ num: i + 1, he, ar })) } });

const WANT = ["בִּדִּי", "בִּדַּכּ", "בִּדֵּכּ", "בִּדּוֹ", "בִּדְּהַא", "בִּדְּנַא", "בִּדְּכֹּם", "בִּדְּהֹם"];
const NOT_WANT = ["בִּדִּיש", "בִּדַּכְּש", "בִּדֵּכְּש", "בִּדּוֹש", "בִּדְּהַאש", "בִּדְּנַאש", "בִּדְּכֹּמְש", "בִּדְּהֹמְש"];
const PLAY = ["אַלְעַבּ", "תִלְעַבּ", "תִלְעַבִּי", "יִלְעַבּ", "תִלְעַבּ", "נִלְעַבּ", "תִלְעַבּוּ", "יִלְעַבּוּ"];
const DRINK = ["אַשְרַבּ", "תִשְרַבּ", "תִשְרַבִּי", "יִשְרַבּ", "תִשְרַבּ", "נִשְרַבּ", "תִשְרַבּוּ", "יִשְרַבּוּ"];
const PASS = ["אַנְגַ'ח", "תִנְגַ'ח", "תִנְגַ'חִי", "יִנְגַ'ח", "תִנְגַ'ח", "נִנְגַ'ח", "תִנְגַ'חוּ", "יִנְגַ'חוּ"];
const join = (...cols: (string | string[])[]) => PERSONS.map((_, i) => cols.map((c) => (typeof c === "string" ? c : c[i])).join(" "));

export const PARADIGMS: P[] = [
  grid("biddi_14", "בִּדִּי + עתיד בלי ב' (ספר, עמ' 218–219). בעבר מוסיפים כַּאן קבוע; בדיבור גם כֻּנְת בִּדִּי", [
    { key: "בִּדִּי", he: "רוצה לשחק", cells: join(WANT, PLAY) },
    { key: "כַּאן בִּדִּי", he: "רצה לשחק", cells: join("כַּאן", WANT, PLAY) },
    { key: "בִּדִּיש", he: "לא רוצה לשתות", cells: join(NOT_WANT, DRINK) },
    { key: "מַא כַּאנְש בִּדִּי", he: "לא רצה לשתות", cells: join("מַא כַּאנְש", WANT, DRINK) },
  ]),
  grid("lazem_14", "לַאזֵם + עתיד בלי ב' (ספר, עמ' 223). לַאזֵם לא משתנה לפי הגוף", [
    { key: "לַאזֵם", he: "צריך להצליח", cells: join("לַאזֵם", PASS) },
    { key: "מֻש לַאזֵם", he: "לא צריך להצליח", cells: join("מֻש לַאזֵם", PASS) },
    { key: "כַּאן לַאזֵם", he: "היה צריך להצליח", cells: join("כַּאן לַאזֵם", PASS) },
    { key: "מַא כַּאנְש לַאזֵם", he: "לא היה צריך להצליח", cells: join("מַא כַּאנְש לַאזֵם", PASS) },
  ]),
  grid("iyya_14", "אִיַּא + כינוי = \"את\" (ספר, עמ' 222). אחרי בִּדִּי: אני רוצה ש…; אחרי פועל עם כינוי: אַבִּיעַכּ אִיַּאהֹם; וגם אַנַא וְאִיַּאכּ = אני ואתה", [
    { key: "אִיַּא", he: "אותי, אותך…", cells: ["אִיַּאנִי", "אִיַּאכּ", "אִיַּאכִּי", "אִיַּאה", "אִיַּאהַא", "אִיַּאנַא", "אִיַּאכֹּם", "אִיַּאהֹם"] },
    { key: "בִּדִּי אִיַּא", he: "רוצה אותי, אותך…", cells: ["בִּדַּכּ אִיַּאנִי", "בִּדִּי אִיַּאכּ", "בִּדִּי אִיַּאכִּי", "בִּדִּי אִיַּאה", "בִּדִּי אִיַּאהַא", "בִּדַּכּ אִיַּאנַא", "בִּדִּי אִיַּאכֹּם", "בִּדִּי אִיַּאהֹם"] },
  ]),
  drill("drill_biddi_14", "משפטי בִּדִּי — מפגש 14", "ספר, עמ' 220–221", BIDDI),
  drill("drill_lazem_14", "משפטי לַאזֵם — מפגש 14", "ספר, עמ' 224–225", LAZEM),
  drill("drill_practice_14", "תרגול אחרי מפגש 14", "ספר, עמ' 335–337", PRACTICE),
];
