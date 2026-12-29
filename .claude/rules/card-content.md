---
paths:
  - "scripts/insert-*.ts"
  - "scripts/data/**"
  - "scripts/mufeed/**"
  - "lib/tips.ts"
---

# Card content

- Course and teacher first: a form that Ariel heard in class wins over a dictionary (`course_verified = true`). Only רונן counts as the teacher in class recordings.
- **MuFeed** is the second source, after the book. `python3 -I scripts/mufeed/dump.py` downloads its dictionary with Ariel's login into `scripts/mufeed/dict.json` (not in git; it grows, so rerun it). `local_lookup.py` and `cmp.py` compare the deck. Take a form only when the Arabic, the transliteration and a word of the meaning all match; then set `mufeed_verified = true`. It writes ֵ where the book writes ֶ: the book wins.
- `fixBet` in `lib/word-lookup.ts` puts the dagesh in every ב.
- ق in Palestinian is mostly said as א. The card keeps ק when the source writes ק.
- The Latin spelling in Ariel's notes decides the nikud. Do not store it on the card.
- A note that contains "מאומת" skips the "ניקוד משוער" suffix.
- Two cards that share a transliteration are often an inflected form (מְנִיח and its plural), not a mistake. Ask before you merge.
- A new card needs its `card_srs` row. Without it the card never appears in review, and nothing warns you.
- Class recording: ffmpeg into mono mp3 parts, Groq transcript, then the book and MuFeed for the nikud. First check that the picture moves and the sound is not silent along the whole file.
