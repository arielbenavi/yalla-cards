// Proverbs that are not cards in the deck, added to the deck's own proverbs and expressions
// (/api/proverbs) for the daily proverb. Ariel kept only this one from Madrasa's list (2026-11-07).
export type Proverb = { id: string; ar: string; tr: string; he: string; note?: string };

// Cards Ariel does not want as the daily proverb (the cards themselves stay in the deck).
export const HIDDEN_PROVERB_PREFIXES = [
  "e1c7ca35", // אִלְחַמְדֻלִלַּה (2.12)
  "8ec70da4", // מַתַ'ל, the word "proverb" itself (2.12)
  "6c43cd3e", // אֵלְחַק מַעַכּ, shown together with חַקַּכּ עַלַיּ (2.12)
];

/** Two cards shown as one daily proverb: the key is shown, the value is added to it. */
export const MERGED_PROVERB_PREFIXES: Record<string, string> = { "932f3d52": "6c43cd3e" };

export const EXTRA_PROVERBS: Proverb[] = [
  { id: "m3", ar: "إطلع فلمك", tr: "אִטְלַע פִלְמַכּ", he: "צא מהסרט", note: "הביטוי קיים אחד לאחד בעברית ובערבית פלשתינאית, אך לא נהוג במדינות אחרות." },
];
