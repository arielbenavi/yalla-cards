# Checks before a push

`npm run check` runs all of them, cheapest first, and stops at the first failure. `git push` runs the same through `.githooks/pre-push` (skipped when this exact commit already passed). On a new clone, once: `git config core.hooksPath .githooks`.

| Step | What | Where |
|---|---|---|
| 1 | Types | `tsc --noEmit` |
| 2 | Unit tests | `tests/unit/*.test.ts` (`npm run test:unit`) |
| 3 | Full Playwright suite, one retry | `tests/e2e/*.spec.ts` |
| 4 | Build (with the offline review) | `npm run build` |

After Vercel has deployed: `npm run check:prod`, the specs that write nothing, against the live site.

`npm run lint` is not in the list: it reports thousands of old problems.

## What covers what
| Area | Tests |
|---|---|
| Review: order, audio on flip, changing a rating after הקודם, grammar table, זכר/נקבה/רבים | unit/card-form, review-forms, review-order, review-audio-prompt, review-regrade, grammar-in-review, speak-additions, ar-to-he |
| Never writes FSRS from practice | reversibility |
| Import and recordings | import-flow, auto-clip, review-admin-range |
| Practice and games | focused-practice, inflection-drill, possessives, forms-round, letters, picture-game |
| תכנים: whole series, continue, video list | content-series, content-watch, watch, unit/playlists |
| Daily proverb | daily-proverbs |
| Deck download (only changed parts), login with the server down | unit/deck-cache, auth-handoff |
| Google sign-in, session cookie, who is allowed | unit/google-login, auth-handoff |
| File links and uploads | unit/s3, auto-clip |
| Lesson data: letters, dagesh in ב, no duplicates | unit/meeting-14 (meeting 14 and the book parts of 10–11) |
| Report button (text, screen, no network) | report-button |

## Rules
- A feature or a bug fix adds its test in the same commit. A test file in either folder is picked up by itself.
- Tests run on the real database: mock the calls that write, or use `dry_run`.
- A failure is fixed or reported, never skipped. A test that passes only on retry is reported as flaky.
