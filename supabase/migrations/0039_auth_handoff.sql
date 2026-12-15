-- iPhone app sign-in: Google finishes in the Safari sheet, which drops the
-- one-time code here under a random nonce; the app's web view picks it up and
-- exchanges it (it holds the PKCE verifier, so the code alone is useless).
-- Replaces the il.ariel.yalla:// return, which stopped reaching the app.
create table if not exists auth_handoff (
  nonce text primary key,
  code text not null,
  created_at timestamptz not null default now()
);
alter table auth_handoff enable row level security;
