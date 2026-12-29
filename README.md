# Yalla Cards

Personal spaced-repetition app for spoken Palestinian Arabic (Jerusalem/Jaffa dialect) via Hebrew transliteration. Single user, deployed on Vercel.

## Stack

- Next.js App Router + TypeScript, deployed on Vercel
- Neon (free plan): Postgres, files and login, through `supabase-js` ([docs/neon.md](docs/neon.md)). The variables are still called `SUPABASE_*`
- An iPhone app in Capacitor (`mobile/`) with an offline review
- `ts-fsrs` for spaced-repetition scheduling
- Gemini for parsing lesson notes/photos in `/inbox` (no credits since 12.12.2026)
- Groq (`whisper-large-v3`) for transcription
- `ffmpeg.wasm` (client-side) for recording transcode + clip cutting

## Setup

1. Copy `.env.local.example` → `.env.local`, fill all values
2. `npm install && npm run dev`
3. New migrations: `npx tsx scripts/migrate.ts`
4. Once per clone: `git config core.hooksPath .githooks`

## Key design decisions

**FSRS queue:** new cards ordered by insertion date (= lesson order). Don't randomize. Cards marked Easy today are excluded from today's daily queue.

**Audio:** full recordings are Opus/Ogg (small, desktop-only). Per-card clips are MP3 (iOS-compatible). iOS Safari can't play Opus, so the recording detail page won't work on iPhone — that's accepted; review (`/review`) works everywhere.

**`songs.lyrics_parsed`** is `LyricLine[]`:
```ts
type LyricLine = { line: string; words: LyricWord[]; timestamp?: string }
type LyricWord = { ar: string; he: string; translit: string }
```
Non-Arabic lines (English, German): set `words: []`.

## Where to start

- **Rules, map and commands, for any AI tool or person: [AGENTS.md](AGENTS.md)** (start here)
- **Current state, plans and ideas: [docs/STATE.md](docs/STATE.md)**
- Tests: [docs/testing.md](docs/testing.md)
- Queue, database and card rules: [.claude/rules/](.claude/rules/)
- What was done and why: [docs/done-log.md](docs/done-log.md)
