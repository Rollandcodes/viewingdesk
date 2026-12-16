-- ViewingDesk migration 005: property photo uploads (Supabase Storage).
-- Run after 001-004 in Supabase Dashboard > SQL Editor. Safe to re-run.
-- Bucket is public-read (listing photos are marketing material); writes are
-- restricted to members of the agency named by the first path folder:
--   property-photos/<agency_id>/<property_id>/<file>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-photos','property-photos',true,5242880,
        array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update
  set public=excluded.public,
      file_size_limit=excluded.file_size_limit,
      allowed_mime_types=excluded.allowed_mime_types;

-- True only when the first folder is a uuid agency the caller belongs to.
create or replace function public.owns_photo_path(object_name text)
returns boolean language sql security definer stable as $$
  select case
    when (storage.foldername(object_name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then is_member(((storage.foldername(object_name))[1])::uuid)
    else false end
$$;

drop policy if exists property_photos_read on storage.objects;
create policy property_photos_read on storage.objects
  for select using (bucket_id='property-photos');

drop policy if exists property_photos_insert on storage.objects;
create policy property_photos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id='property-photos' and public.owns_photo_path(name));

drop policy if exists property_photos_update on storage.objects;
create policy property_photos_update on storage.objects
  for update to authenticated
  using (bucket_id='property-photos' and public.owns_photo_path(name))
  with check (bucket_id='property-photos' and public.owns_photo_path(name));

drop policy if exists property_photos_delete on storage.objects;
create policy property_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id='property-photos' and public.owns_photo_path(name));
-- property_images rows are already agency-scoped by RLS (migration 002).
