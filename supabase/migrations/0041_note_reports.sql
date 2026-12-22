-- The report button on every screen (Ariel, 21.12): what he wrote goes into notes
-- (tag "דיווח"), with the screen it came from.
-- context: path, title, visible text, card ids, viewport, recent errors, build.
-- screenshot_path: a JPEG in the private storage bucket "reports".
alter table notes add column if not exists context jsonb;
alter table notes add column if not exists screenshot_path text;

insert into storage.buckets (id, name, public) values ('reports', 'reports', false)
on conflict (id) do nothing;
