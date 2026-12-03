-- Accorder step 2: saved highlights.
-- Paste this into Supabase > SQL Editor > New query, then press Run.
-- It is safe to run more than once.

create table if not exists public.highlights (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book_id       uuid not null references public.books (id) on delete cascade,
  page          integer not null,
  start_offset  integer not null,
  end_offset    integer not null,
  text          text not null,
  color         text not null default 'yellow',
  created_at    timestamptz not null default now(),
  constraint highlights_range check (end_offset > start_offset),
  constraint highlights_color check (color in ('yellow', 'green', 'blue', 'pink'))
);

create index if not exists highlights_book_idx on public.highlights (book_id, page);

alter table public.highlights enable row level security;

drop policy if exists "Readers manage their own highlights" on public.highlights;
create policy "Readers manage their own highlights"
  on public.highlights for all
  to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.books b where b.id = book_id and b.user_id = auth.uid())
  );
