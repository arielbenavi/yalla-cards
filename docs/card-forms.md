# זכר / נקבה / רבים בחזרה

Ariel, 2.12: every card comes back at random as masculine, feminine or plural. Built in `lib/card-form.ts`, shown by `mobile/src/App.tsx`.

- **Which cards:** words with more than one form: a plural (`plural_form`), "זכר / נקבה / רבים" written on the card, or "נקבה: …" in `plural_form`. 600-odd words. No form is generated; only forms already on the card.
- **When:** only in FSRS state Review. A new word, or one relearned after שוב, shows its base.
- **Random but fixed per repetition** (hash of the card and `reps`), so going back shows what was graded.
- **Screen:** a label זכר / נקבה / רבים (on the front for ע→ת, after the flip for ת→ע); the answer also shows the base card. The recording is the base form, so it does not autoplay on another one; the button still works.
- **FSRS:** the grade is the card's own review. Nothing else is written. `learning_events` gets `card_form_graded` `{ form, rating }`.
- **Off switch:** `FORMS_IN_REVIEW`.
- **The forms round's A/B test** ([forms-round.md](forms-round.md)) is no longer clean from 2.12: both groups now meet plurals in the review.
- **Missing:** most cards have no feminine, since MuFeed has no feminine field.
