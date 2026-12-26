-- =============================================================================
-- 0011_oms_logos_bucket_and_manager_title.sql
-- Public-read storage bucket for organization logos/icons + clean manager title
-- =============================================================================

-- Storage bucket for organization logos (public read for login/invite/sidebar display)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'oms-logos',
  'oms-logos',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

drop policy if exists oms_logos_select_public on storage.objects;
create policy oms_logos_select_public on storage.objects
  for select using (bucket_id = 'oms-logos');

drop policy if exists oms_logos_insert_admin on storage.objects;
create policy oms_logos_insert_admin on storage.objects
  for insert with check (
    bucket_id = 'oms-logos'
    and split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_org_permission(split_part(name, '/', 1)::uuid, 'org.manage')
  );

drop policy if exists oms_logos_update_admin on storage.objects;
create policy oms_logos_update_admin on storage.objects
  for update using (
    bucket_id = 'oms-logos'
    and split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_org_permission(split_part(name, '/', 1)::uuid, 'org.manage')
  );

drop policy if exists oms_logos_delete_admin on storage.objects;
create policy oms_logos_delete_admin on storage.objects
  for delete using (
    bucket_id = 'oms-logos'
    and split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_org_permission(split_part(name, '/', 1)::uuid, 'org.manage')
  );
