-- "Push to today": cards Ariel lifts from the general review (/browse) into
-- today's daily queue. The queue shows a pushed card first until it is
-- reviewed after the push. FSRS state (card_srs) is not touched.
create table if not exists daily_push (
  card_srs_id uuid primary key references card_srs(id) on delete cascade,
  pushed_at timestamptz not null default now()
);
alter table daily_push enable row level security;
