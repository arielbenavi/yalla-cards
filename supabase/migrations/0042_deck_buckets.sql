-- Reading the deck without downloading all of it each time (22.12.2026: the free
-- plan's 5GB of traffic ran out; every grade downloaded all 3,740 cards).
-- The deck is split into 64 parts by the first bits of card_srs.id. The site asks
-- for the parts' fingerprints and reads only parts whose fingerprint it has not
-- seen (lib/deck-cache.ts). Read only: nothing here writes.
create or replace function deck_rows() returns table (bucket int, id uuid, r jsonb)
language sql stable set search_path = public, pg_catalog as $$
  select get_byte(uuid_send(s.id), 0) / 4, s.id,
    jsonb_build_object(
      'id', s.id, 'direction', s.direction, 'due', s.due, 'stability', s.stability,
      'difficulty', s.difficulty, 'elapsed_days', s.elapsed_days, 'scheduled_days', s.scheduled_days,
      'learning_steps', s.learning_steps, 'reps', s.reps, 'lapses', s.lapses, 'state', s.state,
      'last_review', s.last_review,
      'card', jsonb_build_object(
        'id', c.id, 'hebrew_meaning', c.hebrew_meaning, 'translit_nikud', c.translit_nikud,
        'arabic_script', c.arabic_script, 'item_type', c.item_type, 'notes', c.notes,
        'plural_form', c.plural_form, 'course_verified', c.course_verified, 'clip_path', c.clip_path,
        'lesson_id', c.lesson_id, 'audio_start_sec', c.audio_start_sec, 'audio_end_sec', c.audio_end_sec))
  from card_srs s join cards c on c.id = s.card_id
$$;

create or replace function deck_hashes() returns jsonb
language sql stable set search_path = public, pg_catalog as $$
  select coalesce(jsonb_object_agg(bucket, h), '{}'::jsonb)
  from (select bucket, md5(string_agg(r::text, '' order by id)) h from deck_rows() group by bucket) x
$$;

-- The fingerprint comes with the rows, from the same instant
create or replace function deck_bucket(b int) returns jsonb
language sql stable set search_path = public, pg_catalog as $$
  select jsonb_build_object('hash', md5(string_agg(r::text, '' order by id)), 'rows', coalesce(jsonb_agg(r order by id), '[]'::jsonb))
  from deck_rows() where bucket = b
$$;

revoke execute on function deck_rows(), deck_hashes(), deck_bucket(int) from public, anon, authenticated;
grant execute on function deck_rows(), deck_hashes(), deck_bucket(int) to service_role;
