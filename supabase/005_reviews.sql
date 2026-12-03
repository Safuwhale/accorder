-- Accorder step 4, part 3: the daily review (spaced repetition).
-- Paste into Supabase > SQL Editor and press Run. It is safe to run more than once.

-- One row per highlight or saved item the reader has reviewed: when to show it next,
-- and how well they remembered it so far.
create table if not exists public.reviews (
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_kind         text not null,             -- 'highlight' or 'saved'
  item_id           uuid not null,
  due_on            date not null,
  interval_days     integer not null default 0,
  ease              real not null default 2.5,
  reps              integer not null default 0,
  lapses            integer not null default 0,
  last_reviewed_at  timestamptz,
  primary key (user_id, item_kind, item_id),
  constraint reviews_kind check (item_kind in ('highlight', 'saved'))
);

create index if not exists reviews_due_idx on public.reviews (user_id, due_on);

alter table public.reviews enable row level security;

drop policy if exists "Readers manage their own reviews" on public.reviews;
create policy "Readers manage their own reviews"
  on public.reviews for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on table public.reviews to authenticated;
