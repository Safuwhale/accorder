-- Accorder: let signed-in readers use the tables.
-- Newer Supabase projects don't grant table access automatically, which shows up
-- as "permission denied for table books". Row-level security still limits each
-- reader to their own rows. Paste into Supabase > SQL Editor and press Run.
-- It is safe to run more than once.

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.books to authenticated;
grant select, insert, update, delete on table public.highlights to authenticated;
