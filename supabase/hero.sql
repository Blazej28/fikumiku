-- Fikumiku: "bohater dziecka". Krótki opis wyglądu dziecka jako postaci z kolorowanki.
-- Zdjęcie dziecka NIE jest zapisywane: służy tylko do jednorazowego opisu.
-- Uruchom raz w Supabase → SQL Editor. Dotyka tylko tabeli fk_kids.
alter table public.fk_kids add column if not exists hero text;
alter table public.fk_kids add column if not exists hero_pl text;
