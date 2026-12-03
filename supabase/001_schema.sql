-- Accorder database setup.
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- It is safe to run more than once.

-- 1. The books table: one row per PDF a reader uploads.
create table if not exists public.books (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null,
  file_path   text not null,
  size_bytes  bigint,
  last_page   integer not null default 1,
  created_at  timestamptz not null default now()
);

create index if not exists books_user_id_idx on public.books (user_id);

-- Readers can only see and change their own books.
alter table public.books enable row level security;

drop policy if exists "Readers manage their own books" on public.books;
create policy "Readers manage their own books"
  on public.books for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 2. A private storage bucket for the PDF files (50 MB max per file).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('books', 'books', false, 52428800, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Each reader's files live in a folder named after their user id,
-- and only they can read, add or delete files there.
drop policy if exists "Readers read their own PDFs" on storage.objects;
create policy "Readers read their own PDFs"
  on storage.objects for select to authenticated
  using (bucket_id = 'books' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Readers upload their own PDFs" on storage.objects;
create policy "Readers upload their own PDFs"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'books' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Readers delete their own PDFs" on storage.objects;
create policy "Readers delete their own PDFs"
  on storage.objects for delete to authenticated
  using (bucket_id = 'books' and (storage.foldername(name))[1] = auth.uid()::text);
