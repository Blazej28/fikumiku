-- Photos that family members e-mail to a mom's personal address. They are NOT drawn
-- automatically: the mom picks which ones become coloring pages. Kept until she deletes them (see photo-library.sql).
-- Files live in the private bucket fikumiku-obrazki under <user id>/inbox/<id>.jpg.
create table if not exists public.fk_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  from_email text not null,
  filename text,
  used_project_id uuid references public.fk_projects(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.fk_photos enable row level security;
create index if not exists fk_photos_user_created on public.fk_photos (user_id, created_at desc);
drop policy if exists "fk photos read own" on public.fk_photos;
create policy "fk photos read own" on public.fk_photos for select using ((select auth.uid()) = user_id);
drop policy if exists "fk photos update own" on public.fk_photos;
create policy "fk photos update own" on public.fk_photos for update using ((select auth.uid()) = user_id);
drop policy if exists "fk photos delete own" on public.fk_photos;
create policy "fk photos delete own" on public.fk_photos for delete using ((select auth.uid()) = user_id);
