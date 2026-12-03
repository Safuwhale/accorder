-- Accorder step 4, part 2: bookshelf covers and progress, plus saved notes, words and facts.
-- Paste into Supabase > SQL Editor and press Run. It is safe to run more than once.

-- 1. Covers, page counts and "last opened" for the bookshelf.
alter table public.books add column if not exists num_pages integer;
alter table public.books add column if not exists cover_path text;
alter table public.books add column if not exists last_opened_at timestamptz;

-- Let the storage bucket also hold cover images.
update storage.buckets
  set allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  where id = 'books';

-- Readers may replace their own cover images.
drop policy if exists "Readers update their own files" on storage.objects;
create policy "Readers update their own files"
  on storage.objects for update to authenticated
  using (bucket_id = 'books' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'books' and (storage.foldername(name))[1] = auth.uid()::text);

-- 2. Things a reader saves: notes, passages, words and fact checks.
create table if not exists public.saved_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book_id       uuid references public.books (id) on delete set null,
  kind          text not null,
  page          integer,
  start_offset  integer,
  quote         text,          -- the words from the book
  note          text,          -- what the reader wrote
  data          jsonb,         -- a word's meaning or a fact check's result
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint saved_items_kind check (kind in ('note', 'passage', 'word', 'fact'))
);

create index if not exists saved_items_user_idx on public.saved_items (user_id, kind, created_at desc);
create index if not exists saved_items_book_idx on public.saved_items (book_id, page);

alter table public.saved_items enable row level security;

drop policy if exists "Readers manage their own saved items" on public.saved_items;
create policy "Readers manage their own saved items"
  on public.saved_items for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on table public.saved_items to authenticated;
