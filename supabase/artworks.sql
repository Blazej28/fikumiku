-- Fikumiku: prace pokolorowane na ekranie (galeria każdego dziecka).
-- Uruchom raz w Supabase → SQL Editor. Dotyka tylko tabel z przedrostkiem fk_.
-- Pliki leżą w prywatnym buckecie fikumiku-obrazki pod <user id>/prace/<kid id>/<id>.png.
create table if not exists public.fk_artworks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kid_id uuid not null references public.fk_kids on delete cascade,
  page_id uuid references public.fk_pages on delete set null,
  title text not null default '',
  image_path text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists fk_artworks_kid_idx on public.fk_artworks (kid_id, updated_at desc);
create index if not exists fk_artworks_user_idx on public.fk_artworks (user_id, updated_at desc);
alter table public.fk_artworks enable row level security;
drop policy if exists "fk own artworks" on public.fk_artworks;
create policy "fk own artworks" on public.fk_artworks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
