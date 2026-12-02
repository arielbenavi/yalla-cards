// A known word comes back in the review at random as masculine, feminine or plural (Ariel, 2.12).
// Display only: the grade is the card's own, and nothing here touches FSRS. docs/card-forms.md
import type { DeckCard } from "@/lib/daily-queue";
import { hasOwnPlural } from "@/lib/forms-round";

/** Off switch. */
export const FORMS_IN_REVIEW = true;

export type CardForm = { kind: "base" | "m" | "f" | "pl"; translit: string; hebrew: string; label: string | null };

const LABEL = { m: "זכר", f: "נקבה", pl: "רבים" } as const;
const FINALS: Record<string, string> = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
const bare = (s: string) => s.replace(/[֑-ׇ]/g, "").replace(/[ךםןףץ]/g, (c) => FINALS[c]).replace(/[()'׳\s]/g, "");
const noParens = (s: string) => s.replace(/\([^)]*\)/g, "").split(";")[0].trim();
const parts = (s: string) => s.split(/\s+[/·]\s+/).map((p) => p.trim()).filter(Boolean);

type Word = Pick<DeckCard, "translit_nikud" | "hebrew_meaning" | "item_type" | "plural_form">;

/** The forms a word card has beyond its base; empty when it has only one. */
export function formsOf(card: Word): CardForm[] {
  if (card.item_type !== "word") return [];
  const tr = parts(card.translit_nikud);
  const he = parts(noParens(card.hebrew_meaning));
  const meaning = noParens(card.hebrew_meaning) || card.hebrew_meaning;
  const heAt = (i: number) => (he.length === tr.length ? he[i] : meaning);
  const form = (kind: "m" | "f" | "pl", translit: string, hebrew: string): CardForm => ({ kind, translit, hebrew, label: LABEL[kind] });
  const out: CardForm[] = [];

  const colour = tr.length === 3 && /ז\s*·\s*נ\s*·\s*ר/.test(card.hebrew_meaning);
  // "x / y" is also two synonyms or past / present, so the Hebrew has to say feminine too
  const feminine =
    colour ||
    (tr.length >= 2 &&
      /[הת]$/.test(bare(tr[1])) &&
      bare(tr[1]).slice(0, -1) === bare(tr[0]) &&
      (/נקבה|\(נ['׳]?\)/.test(card.hebrew_meaning) ||
        (he.length === tr.length && /[התי]$/.test(he[1]) && bare(he[1]).startsWith(bare(he[0]).slice(0, -1)))));
  const noted = card.plural_form?.match(/נקבה:\s*(\S+)/)?.[1];
  if (feminine) out.push(form("m", tr[0], heAt(0)), form("f", tr[1], heAt(1)));
  else if (noted) out.push(form("f", noted, meaning));

  // "אַסְאִלֵה, סֻאַאלַאת" / "קְלַאם (עטים)" / "שַאטְרִין. יַא שַאטֵר=…": the first plural
  const plural = (card.plural_form ?? "").split(/[;,.(]|\s\/\s/)[0].trim();
  if (feminine && tr[2]) out.push(form("pl", tr[2], heAt(2)));
  else if (hasOwnPlural(card.translit_nikud, plural)) {
    const i = tr.findIndex((p) => bare(p) === bare(plural));
    out.push(form("pl", plural, i > 0 ? heAt(i) : feminine || tr.length > 1 ? heAt(0) : meaning));
  }
  return out;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  // Final mix, so ids that differ only at the end spread too
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * The form to show this time. Random across cards and repetitions, but fixed for one repetition,
 * so going back (הקודם) shows what was graded. Only cards in Review (state 2): a word is learned,
 * or relearned after שוב, in its base form.
 */
export function pickForm(card: Word & Pick<DeckCard, "card_srs_id" | "srs">): CardForm {
  const base: CardForm = { kind: "base", translit: card.translit_nikud, hebrew: card.hebrew_meaning, label: null };
  if (!FORMS_IN_REVIEW || card.srs.state !== 2) return base;
  const forms = formsOf(card);
  if (!forms.length) return base;
  const all = forms.some((f) => f.kind === "m") ? forms : [base, ...forms];
  return all[hash(`${card.card_srs_id}:${card.srs.reps}`) % all.length];
}
