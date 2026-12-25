-- =============================================================================
-- 0004_auth_bootstrap_and_org_seed.sql
-- Auto-create public.profiles on signup + atomic organization bootstrap RPC
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Automatically sync new auth.users rows into public.profiles
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- Atomic organization bootstrap RPC (solves RLS chicken-and-egg on creation)
-- Seeds org, admin role, creator membership, roles, permissions, statuses,
-- and contribution categories from the supplied JSON template payload.
-- -----------------------------------------------------------------------------
create or replace function public.bootstrap_organization(
  p_name text,
  p_slug text,
  p_description text default null,
  p_template_key text default 'custom',
  p_brand_color text default '#1d4ed8',
  p_terminology jsonb default '{}'::jsonb,
  p_roles jsonb default '[]'::jsonb,
  p_statuses jsonb default '[]'::jsonb,
  p_contribution_categories jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_org_id uuid;
  v_membership_id uuid;
  v_admin_role_id uuid;
  v_role jsonb;
  v_role_id uuid;
  v_perm jsonb;
  v_status jsonb;
  v_cat jsonb;
  v_sort integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required to create an organization';
  end if;

  if p_slug !~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$' then
    raise exception 'Invalid organization slug format';
  end if;

  -- Ensure profile exists for the caller
  insert into public.profiles (id, email, full_name)
  select u.id, coalesce(u.email, ''), coalesce(u.raw_user_meta_data ->> 'full_name', split_part(coalesce(u.email, ''), '@', 1))
  from auth.users u
  where u.id = v_user_id
  on conflict (id) do nothing;

  insert into public.organizations (
    slug, name, description, template_key, brand_color, terminology, created_by
  ) values (
    p_slug, trim(p_name), nullif(trim(coalesce(p_description, '')), ''), p_template_key, p_brand_color, coalesce(p_terminology, '{}'::jsonb), v_user_id
  )
  returning id into v_org_id;

  insert into public.org_memberships (org_id, user_id, status, title)
  values (v_org_id, v_user_id, 'active', 'Workspace Admin')
  returning id into v_membership_id;

  -- Seed configurable roles & permissions
  for v_role in select * from jsonb_array_elements(coalesce(p_roles, '[]'::jsonb))
  loop
    insert into public.roles (org_id, key, name, is_system, is_admin)
    values (
      v_org_id,
      v_role ->> 'key',
      v_role ->> 'name',
      true,
      coalesce((v_role ->> 'isAdmin')::boolean, false)
    )
    returning id into v_role_id;

    if coalesce((v_role ->> 'isAdmin')::boolean, false) and v_admin_role_id is null then
      v_admin_role_id := v_role_id;
    end if;

    for v_perm in select * from jsonb_array_elements(coalesce(v_role -> 'permissions', '[]'::jsonb))
    loop
      insert into public.role_permissions (org_id, role_id, permission_key, scope)
      values (
        v_org_id,
        v_role_id,
        v_perm ->> 'key',
        coalesce(v_perm ->> 'scope', 'org')
      )
      on conflict do nothing;
    end loop;
  end loop;

  -- Guarantee an admin role exists even if template roles were empty
  if v_admin_role_id is null then
    insert into public.roles (org_id, key, name, is_system, is_admin)
    values (v_org_id, 'admin', 'Workspace Admin', true, true)
    returning id into v_admin_role_id;
  end if;

  insert into public.member_role_assignments (org_id, membership_id, role_id, assigned_by)
  values (v_org_id, v_membership_id, v_admin_role_id, v_user_id);

  -- Seed configurable workflow statuses
  v_sort := 0;
  for v_status in select * from jsonb_array_elements(coalesce(p_statuses, '[]'::jsonb))
  loop
    insert into public.workflow_statuses (
      org_id, key, label, lifecycle, color_hex, sort_order,
      requires_reason, requires_evidence, is_default, is_terminal
    ) values (
      v_org_id,
      v_status ->> 'key',
      v_status ->> 'label',
      (v_status ->> 'lifecycle')::public.lifecycle_category,
      coalesce(v_status ->> 'colorHex', '#64748b'),
      v_sort,
      coalesce((v_status ->> 'requiresReason')::boolean, false),
      coalesce((v_status ->> 'requiresEvidence')::boolean, false),
      coalesce((v_status ->> 'isDefault')::boolean, false),
      coalesce((v_status ->> 'isTerminal')::boolean, false)
    );
    v_sort := v_sort + 1;
  end loop;

  -- Seed contribution categories
  v_sort := 0;
  for v_cat in select * from jsonb_array_elements(coalesce(p_contribution_categories, '[]'::jsonb))
  loop
    insert into public.contribution_categories (
      org_id, key, name, requires_evidence, sort_order
    ) values (
      v_org_id,
      v_cat ->> 'key',
      v_cat ->> 'name',
      coalesce((v_cat ->> 'requiresEvidence')::boolean, true),
      v_sort
    );
    v_sort := v_sort + 1;
  end loop;

  insert into public.audit_logs (org_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    v_org_id,
    v_user_id,
    'org.created',
    'organization',
    v_org_id,
    jsonb_build_object('template_key', p_template_key, 'slug', p_slug)
  );

  return v_org_id;
end;
$$;

revoke all on function public.bootstrap_organization(text, text, text, text, text, jsonb, jsonb, jsonb, jsonb) from public;
grant execute on function public.bootstrap_organization(text, text, text, text, text, jsonb, jsonb, jsonb, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- Lock down helper functions to authenticated users only
-- -----------------------------------------------------------------------------
revoke all on function public.is_org_member(uuid) from anon;
revoke all on function public.has_org_permission(uuid, text, uuid) from anon;
revoke all on function public.is_unit_member(uuid, uuid) from anon;

-- Storage bucket for private org attachments (if storage schema exists)
insert into storage.buckets (id, name, public, file_size_limit)
values ('oms-attachments', 'oms-attachments', false, 20971520)
on conflict (id) do nothing;

-- Storage RLS: users may only read/upload within their active org's prefix `<org_id>/...`
drop policy if exists oms_storage_select_org on storage.objects;
create policy oms_storage_select_org on storage.objects
  for select using (
    bucket_id = 'oms-attachments'
    and split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_org_member(split_part(name, '/', 1)::uuid)
  );

drop policy if exists oms_storage_insert_org on storage.objects;
create policy oms_storage_insert_org on storage.objects
  for insert with check (
    bucket_id = 'oms-attachments'
    and split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_org_member(split_part(name, '/', 1)::uuid)
  );

drop policy if exists oms_storage_delete_org on storage.objects;
create policy oms_storage_delete_org on storage.objects
  for delete using (
    bucket_id = 'oms-attachments'
    and split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.has_org_permission(split_part(name, '/', 1)::uuid, 'org.manage')
  );

-- -----------------------------------------------------------------------------
-- Safe helper RPC: resolve active user's memberships + org summaries
-- -----------------------------------------------------------------------------
create or replace function public.get_my_organizations()
returns table (
  org_id uuid,
  slug text,
  name text,
  brand_color text,
  template_key text,
  membership_id uuid,
  membership_status public.membership_status,
  title text
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    o.id as org_id,
    o.slug,
    o.name,
    o.brand_color,
    o.template_key,
    m.id as membership_id,
    m.status as membership_status,
    m.title
  from public.org_memberships m
  join public.organizations o on o.id = m.org_id
  where m.user_id = auth.uid()
    and m.status = 'active'
    and o.is_active = true
  order by o.name asc;
$$;
