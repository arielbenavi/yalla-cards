# yalla-cards: current state

Updated 2026-12-29. Only what is open: running, next, questions, ideas. Rules and commands are in [AGENTS.md](../AGENTS.md). Finished work goes to [done-log.md](done-log.md) in the same commit, and its line here is removed.

## Now
- The live site is at commit `a167299` (meeting 14, the missed parts of the book). The database is on Neon.
- The current lesson is מפגש 14 (221 cards). Its data: `scripts/data/meeting-14.ts`.

## Waiting for something
- **Recording of meeting 14 (29.12).** Ariel's OBS file froze after 108 seconds. Ariel asks a classmate on WhatsApp on 30.12 (name in note `806c1597`). When it arrives: transcribe with Groq, go over it frame by frame, and add only what is missing to מפגש 14. Do not delete `~/Movies/2026-12-29 18-00-24.mp4` without Ariel's yes.
- **Word on the lock screen: one step left.** The Scriptable widget is on the iPhone lock screen next to "Tel Aviv", but it still shows "Set up": no script is chosen. The script "Yalla" itself works. Choosing the script does not work through iPhone Mirroring (tried again 31.12), so Ariel does it on the phone: hold the lock screen → Customize → Lock Screen → tap the widget, tap it again → Script → Yalla → Done. Then check that the nikud is readable on the lock screen.
- **iPhone app:** the signature is valid until 5.1.2027 16:38. The Mac renews it at 08:30, 13:30 and 20:30, SideStore on the phone at 4:46. If the app does not open, read [ios-app.md](ios-app.md), "When the app does not open".
- **838 files, 800MB (most card audio, course recordings, 12 of 13 scene videos)** are in the blocked Supabase storage. When the block ends: `npx tsx scripts/neon-copy-files.ts --supabase --apply` (never overwrites, safe to rerun). Do not delete the Supabase project before that. Database backup: `~/yalla-cards-backup/2026-12-22/`.
- **Gemini has no credits (error 402).** Stopped by it: the WhatsApp import in /inbox, `subtitle-media.ts`, `feed-annotate.ts`, the daily feed cron. Groq transcription is free and works.
- **Google login is for test users only:** an address must be in `ALLOWED_EMAILS` and in the test users of the Google project ([neon.md](neon.md)). Only Ariel's is there.
- **Class clips:** `clip-speakers.ts --apply` finished; 306 clips have no video. Thousands of proposed clips wait for Ariel's approval. Approved clips are WAV: compress them before many more are approved, storage is 1GB.

## Known test failures (not caused by your change)
- `import-flow.spec.ts:15` needs Gemini credits.
- `watch.spec.ts:5` needs a video that is not in Neon yet.
- `letter-audio.spec.ts:65` and `dialogue-tab.spec.ts` are sometimes flaky. Run them alone before you blame them.

Last full run, 29.12: 104 passed, 2 failed, 1 flaky. The pre-push hook fails because of the first two, so past pushes used `--no-verify` after a full run and Ariel's yes.

## Next, in order
- **תרגול יומי** (spec [practice-daily.md](practice-daily.md), approved 11.11, not built): one button at the top of תרגול, 10 minutes of short mixed rounds from the current meeting.
- **סבב צורות:** `npx tsx scripts/forms-report.ts` was run on 29.12: 98 and 86 reviews per group, not enough data, and no answers in the round itself. Run it again about 19.1.2027. Ask Ariel whether the button after the daily review is visible at all.
- **Ask Ronen:** קִסְם (אל)טַּוַארֵא, probably "emergency room" (marked in the card).
- **Open notes:** a paradigm for אִשְתַרַא / יִשְתְרִי in `verb_conjugations`; MuFeed check of the 22 cards from the meeting 10 recording; particles (בַּעֵד מַא, קַבֵּל מַא, עַשַאן…) should come back more often. Notes that say "check in chatifai" mean: check in the book and MuFeed.
- **Meeting 9 recording:** add what Ariel sends to "מפגש 9" (pattern: `scripts/insert-meeting-9-oral.ts`).
- **MuFeed differences:** [mufeed-review-2026-11-20.md](mufeed-review-2026-11-20.md), 250 left unchanged, mostly conventions.
1. **Cut the rest of the תפצ'לו episodes into scenes:**
   ```bash
   npx tsx scripts/watch-scenes.ts --file <mp4> --series "תפצ'לו ע(א)לעשא" --slug tafaddalu-<name> --cache <dir> --apply
   ```
   The files are in `ARAVIT/תכנים/תפצ'לו ע(א)לעשא/`.
2. **Single-word translation in a scene** sometimes translates the whole sentence (חַ'לְצוּנַא). Improve the per-word prompt in `scripts/watch-scenes.ts`.
3. **Burned-in subtitles:** classify each playlist in "תכנים" as colloquial, literary or none, and reorder. Start with colloquial.
   - Look for Palestinian or Levantine series that can be downloaded with no burned-in subtitles.
   - Burned-in Hebrew ruins practice.
4. **Watch, stage 4:**
   - A bar that hides burned-in subtitles.
   - YouTube playback.
   - Import 10–20 short clips from videosinarabic (permission given; embedding is blocked, so download).
   - "קטע היום" at the end of the daily review.
   - Attach the video clip to the card it came from.
5. **Unverified cards (chatifai is gone; check them against MuFeed and the book instead):**
   - All the unverified cards: רים פרג', מפגש 7, oral meeting 4.11, pp. 87–98, 304–305, Preply Roa (1 and 2), the cards added from videos, the 7 smoking cards (7.11).
   - The situation "שיר שאני אוהב".
6. **Deck typos waiting for Ariel's approval:** אִלְחַאּ' מַעַכּ, גֹ'וֹז, דַפַעְת עַן חַאלי.

## Open questions for Ariel (from notes)
- **מפגש 4.11:** ביזבט ושתייה, מחל פי, the past of "הוא אהב", "אבא שלי רוצה שתבואו למסעדה שלו", (זבן), תנקיד.
- **מפגש 6:** 'רח יעפיכ', 'ואדא חכמי ל-מות', 'אלי כנת'. Find the video "חכמת המדבר". Words from after he left the meeting.
- **מפגש בעפ 5:** ביג'נם, 'שאבן עילו ליחייה', 'ווז' היא ליח'יה'.
- **מפגש 8:** يوم الثلاثاء (literary or spoken). The past form of אִנְתִי on p. 124. Gaps between what he heard and what chatifai pointed.
- **Cards:**
  - בִּדִי is listed as "התחיל" but means "אני רוצה".
  - הַ(א)לְוַלַד/הַ(א)לְבִּנְת needs splitting.
  - 5 cards have broken transliteration (שוּ אִקְצַתַכ and others).
- **Missing tables:** there is no table of place words (פוֹק, תַחְת, קֻדַּאם…). (פַחַץ and מִסֵכּ are in the drill since 20.11, from the book.)
- **Songs:**
  - New songs in the playlist need their lyrics pasted (Inez, TUL8TE and others).
  - The 11 existing songs hold Latin transliteration instead of Hebrew.
- **מפגש בעל פה 11.11:** צ'לַּתְלְנַא חַ'מֵס דַּקַאיֵק ("דלתנא"): ضلتلנא or ضل إلنا? יִחְ'רֵבּ בֵּיתַכּ: he wrote יוחרוב, Ronen says yikhrib; which does he hear?
- **מפגש 8 (10.11):** what is אלי ביראיתכ? "עשאן טרוד עלה" = so that I (אַרֻדּ) or you (תְרֻדּ) answer him? ארה"ב: he wrote אלאומאם אלמותחידה, which is the UN; the US is (א)לְוִלַאיַאת (א)לְמֻתַּחִדֵה. "באיש מהמת..." was cut off. None of these went in.
- **Roa 2:** what is חַפְלֵת בְּלַאיְז (حفلة بلايز)? And שַחְטַה (شحطة) came with no meaning.
- **Words for the translation list** (tag "מילה לתרגום"): טַיַרַאן, מֻבַּאשַר, אִיזַא, וְאַחְיַאנַן, תוּצַל, לִף.

## Ariel's ideas (not built; full text in `notes`)
- **Video player in Lingopie style, for all content:**
  - Videos, recordings, songs, and series without subtitles: automatic subtitles from an episode file.
  - A saved word becomes a card together with its video clip.
  - Compare Soniox and ElevenLabs.
- **Bridge / anchor experiment:** new cards split half and half with statistics collected (docs/learning-plan-2026-11.md).
- **Semantic fields from daily life:** pull purchases from email or Amazon and build word groups by place (kitchen: kettle, microwave…). Mindset: name everything you see. (docs/semantic-fields.md)
- **AI phone calls:** the app calls as if it were mother or a friend and talks in Arabic. For the final app, not now.
- **Notifications for new features:** "האם התאמנת על שיחה היום?" with a button that opens 3 random situations.
- **Conversation simulations built from all the cards:** a strong model derives building blocks for several kinds of conversations.
- **Social feed:** reels in Arabic (Instagram/Facebook, for example the girl who cooks).
  - **Twitter/X research (7.11):** [twitter-feed-research.md](twitter-feed-research.md). The X API on pay-per-use costs about $15/month for 3,000 posts. His following list adds 10 Gazan dialect accounts (Jerusalem/Jaffa voices still missing); most dialect content is on Instagram/Facebook, not X. MVP built 8.11 (see [done-log.md](done-log.md)), Ariel approved importing from X. Waiting for his feedback and an `X_BEARER_TOKEN`.
- **Playlists over 15 videos:** need a YouTube Data API key (ג'ארכ קריבכ, סלם ותעלם, תעלם ותכלם).
- **Offline:** done for review (service worker plus the iPhone app). Not done for the other screens.
- **Forms round (22.11):** beta built 25.11, plural only ([forms-round.md](forms-round.md)); feminine waits for a source.
- **Practice beyond the daily review:** a red dot exists. A popup or "next practice" is still open.
