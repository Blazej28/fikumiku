-- Fikumiku: gallery of finished (colored-in) works. The mom photographs a page
-- her child colored; at the end of the year she downloads an album PDF.
-- Files live in the private bucket fikumiku-obrazki under <user id>/galeria/<id>.jpg.
-- Safe to run more than once. Touches only fk_ tables.
create table if not exists public.fk_gallery (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kid_id uuid references public.fk_kids(id) on delete set null,
  image_path text not null,
  caption text not null default '',
  taken_on date not null default current_date,
  created_at timestamptz not null default now()
);
alter table public.fk_gallery enable row level security;
create index if not exists fk_gallery_user_taken on public.fk_gallery (user_id, taken_on desc);
drop policy if exists "fk gallery own" on public.fk_gallery;
create policy "fk gallery own" on public.fk_gallery for all
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
