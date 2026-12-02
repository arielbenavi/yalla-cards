# MuFeed backup

Why: chatifai went down and took its content with it. This is a private copy of what Ariel's own account (full access, no daily limit) can read. Personal study only: not published, not served by the site, no bulk import into cards.

- **Where:** `~/Backups/mufeed-2026-12-02/` (1.3GB, outside git and sync), with `manifest.json` (counts against the server, sha256) and a README on the structure. It is one copy on one disk.
- **Rerun:** `open -g -a MuFeed`, wait 20s, `python3 scripts/mufeed/backup.py` (read-only, about 2 minutes). New inventory of what the app asks for: `python3 -I scripts/mufeed/inventory.py` (parses the Hermes bundles; REA does not open Hermes bytecode).
- **2.12:** 25 tables, every count equal to the server, nothing refused: 4,475 entries, 16,456 translations, 359 videos with 3,750 sentences and 24,007 word positions, 45 lessons, the study plan (70 stages, 1,288 words), tags, categories and Ariel's own rows; 7 read functions.

- **Media (2.12, Ariel's yes):** 643 of 643 lesson recordings (21MB, `audio/`) and 359 of 359 videos with sound at 480p (1.3GB, 3h 28m, `video/<video id>.mp4`), checked in `media-manifest.json`: sha256, and each video reaches its last sentence. Rerun: `python3 -I scripts/mufeed/backup_media.py ~/Backups/mufeed-2026-12-02` (skips what is there; slow from nothing). Many videos credit other creators': personal use only.

## Not obtained
| What | Why |
|---|---|
| Videos above 480p | 480p was Ariel's choice |
| `users`, `user_entitlements`, `admin_permissions`, `sync_progress`, `lesson_temp_videos`, uploader ids | other people's data or admin tables; not requested |
| Functions that write (advance, save, log, reset) and search functions | not needed |
| Screens and images | BAMA (`DrumFold/tools/bama`) clones an app's look; it does not extract data. Not run |
