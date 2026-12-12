-- Videos in /feed. media_slug: our own copy of the clip (media_items, played with its lines in sync);
-- cues: [{s, e, from, to}] seconds and word range of each spoken line; embed_url: a reel shown in its own player.
-- Rollback: alter table feed_posts drop column media_slug, drop column cues, drop column embed_url;
alter table feed_posts add column if not exists media_slug text;
alter table feed_posts add column if not exists cues jsonb;
alter table feed_posts add column if not exists embed_url text;
