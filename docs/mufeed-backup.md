# MuFeed backup

Why: chatifai went down and took its content with it. This is a private copy of what Ariel's own account (full access, no daily limit) can read. Personal study only: not published, not served by the site, no bulk import into cards.

- **Where:** `~/Backups/mufeed-2026-12-02/` (19MB, outside git and sync), with `manifest.json` (counts against the server, sha256) and a README on the structure. It is one copy on one disk.
- **Rerun:** `open -g -a MuFeed`, wait 20s, `python3 scripts/mufeed/backup.py` (read-only, about 2 minutes). New inventory of what the app asks for: `python3 -I scripts/mufeed/inventory.py` (parses the Hermes bundles; REA does not open Hermes bytecode).
- **2.12:** 25 tables, every count equal to the server, nothing refused: 4,475 entries, 16,456 translations, 359 videos with 3,750 sentences and 24,007 word positions, 45 lessons, the study plan (70 stages, 1,288 words), tags, categories and Ariel's own rows; 7 read functions.

## Not obtained
| What | Why |
|---|---|
| Lesson audio: 643 files in `lesson-audio`, about 20MB (25 sampled) | media, waits for Ariel's yes |
| Videos: 359, at least 3h 20m (by the last sentence of each); about 1.1GB at 480p or 2.3GB at 720p (6 sampled) | media, waits for Ariel's yes; most were made by other creators (`source_credit`) |
| `users`, `user_entitlements`, `admin_permissions`, `sync_progress`, `lesson_temp_videos`, uploader ids | other people's data or admin tables; not requested |
| Functions that write (advance, save, log, reset) and search functions | not needed |
| Screens and images | BAMA (`DrumFold/tools/bama`) clones an app's look; it does not extract data. Not run |
