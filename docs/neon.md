# Neon: database, files and login (since 26.12.2026)

Supabase blocked the project on 22.12 (free traffic used up). The app moved to Neon's free plan: 1GB database, 5GB files, 5GB traffic a month, no card on file. Never offer Ariel an upgrade.

| Part | How it works | Code |
|---|---|---|
| Database | Postgres 18, project `yalla-cards`, Frankfurt. The app reads it through Neon's Data API, which speaks the same protocol as Supabase (PostgREST), so `supabase-js` stays. | `lib/supabase.ts` |
| Access | `SUPABASE_URL` is the Data API address. `SUPABASE_SERVICE_ROLE_KEY` is a ten-year token we signed. Only the role `service_role` can read or write tables. | `scripts/neon-token.ts` |
| Token check | Neon reads our public key at `<NEON_S3_ENDPOINT_URL_S3>/public-keys/jwks.json`. **Never delete that file: without it the whole app loses the database.** | Data API settings in the Neon console |
| Files | One private bucket, `uploads`. The old bucket name comes first in the path: `uploads/recordings/…`. Links are signed in our code, with no request. | `lib/s3.ts`, `lib/storage.ts`, `lib/upload.ts` |
| Login | Google sends a signed `id_token` to `/auth/callback`. We check the signature, so there is no client secret. The email is in our own signed cookie, `yalla_user`, for 30 days. | `lib/google-login.ts`, `lib/auth.ts` |

## Rules
- **Migrations:** `npx tsx scripts/migrate.ts`, as before. After a migration that adds or changes a table or column, refresh the Data API: Neon console → Data API → "Refresh schema cache". Until then the app does not see the change.
- **A new script that moves files** wraps its client: `withFiles(createClient(…))`, from `lib/storage.ts`. Other scripts need no change.
- **A signed link does not tell whether the file exists.** A missing file gives 404 only when it is loaded.
- **Old files** move with `scripts/neon-copy-files.ts` (dry run without `--apply`). It takes identical originals from the Mac, or everything from Supabase with `--supabase` after the block ends. Neon sometimes answers 500 on a large upload: run it again.
- The JSON of a table can be read whole: Neon has no limit of 1,000 rows.
- `.env.local` keeps the Supabase values as `OLD_SUPABASE_*`. An older copy is in `~/yalla-cards-backup/`.

## Vercel needs
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEON_S3_ENDPOINT_URL_S3`, `NEON_S3_ACCESS_KEY_ID`, `NEON_S3_SECRET_ACCESS_KEY`, `NEON_S3_REGION`, `NEON_S3_BUCKET`. Not `NEON_JWT_PRIVATE_KEY` and not the database URLs.

## Google Cloud needs
The OAuth client "Yalla Cards web" (project `project-418317`, account ariel5rols, made 26.12.2026) lists `https://yalla-cards.vercel.app/auth/callback` and `http://localhost:3000/auth/callback` as redirect URIs. Its ID is in `lib/google-login.ts`. The app is in "Testing" status: a new user goes into `ALLOWED_EMAILS` and also into Google Auth Platform → Audience → Test users.

## Setting up again from nothing
1. Create the project, enable the Data API **before** the first migration (it creates the role `authenticated` itself and stops if the role is there).
2. `scripts/migrate.ts`, then `scripts/neon-load.ts` with a backup folder.
3. Create the key pair, upload the public part, add its address as an authentication provider in the Data API settings.
4. `scripts/neon-token.ts`.
