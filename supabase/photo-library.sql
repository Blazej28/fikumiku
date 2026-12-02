-- Photo library: photos from family and photos added to stories stay until the mom deletes them,
-- up to a per-mom limit the superadmin sets in Panel → Superadmin → Płatności (100 by default).
-- Without this column the app still works with the default limit of 100.
alter table public.fk_billing_settings add column if not exists photo_limit integer not null default 100;
