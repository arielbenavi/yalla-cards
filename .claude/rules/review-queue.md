---
paths:
  - "app/api/review/**"
  - "app/review/**"
  - "app/browse/**"
  - "app/api/mobile/**"
  - "lib/daily-queue.ts"
  - "lib/fsrs.ts"
  - "mobile/src/**"
---

# FSRS review queue

The server builds the queue in `app/api/review/queue/route.ts`. The phone builds the same queue with `lib/daily-queue.ts`. Change both together.

- **Daily (default):** due cards + new cards up to `newCardsPerDay` (40). Long items (≥ 4 words) are capped at `newLongShare` (25%) of the day's new cards and spread evenly among the words (`pickNew`, `spreadLong`). Due cards are never held back. Ties in `due` break by `card_srs.id` on both sides.
- **`mode=all`:** everything, `ORDER BY due ASC`.
- **`mode=selected`:** specific IDs, shuffled.
- **Do not randomize new cards.** `ORDER BY due ASC` = insertion order = lesson order. This is intentional.
- **Easy-today filter:** exclude a `card_srs_id` with `review_log.rating = Rating.Easy AND reviewed_at >= today`, in every mode.
- New features may read FSRS state and never write it. A test never presses a rating button: it runs on the real database. See `tests/e2e/review-admin-range.spec.ts`.
- Check the phone against the server: `npx tsx scripts/check-daily-queue.ts https://yalla-cards.vercel.app`.
