-- =============================================================================
-- 0001_core_multi_tenancy.sql
-- Organization Management System — Core multi-tenant foundation, RBAC & audit
-- Target: PostgreSQL 15+ (Supabase compatible)
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- Shared updated_at trigger
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Organizations (tenant root)
-- -----------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$'),
  name text not null check (char_length(trim(name)) between 2 and 120),
  description text,
  template_key text not null default 'custom',
  logo_url text,
  brand_color text not null default '#1d4ed8' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  -- Configurable terminology (e.g., {"unit":"Committee","member":"Member","lead":"Head"})
  terminology jsonb not null default '{}'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_organizations_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- User profiles (synced with auth.users)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  avatar_url text,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Organization memberships (1 account can belong to multiple orgs)
-- -----------------------------------------------------------------------------
create type public.membership_status as enum ('invited', 'active', 'alumni', 'suspended');
create type public.availability_status as enum ('available', 'balanced', 'stretched', 'unavailable');

create table public.org_memberships (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status public.membership_status not null default 'active',
  availability public.availability_status not null default 'balanced',
  availability_note text,
  title text,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  custom_fields jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, user_id),
  unique (org_id, id)
);

create index idx_org_memberships_user on public.org_memberships(user_id);
create index idx_org_memberships_org_status on public.org_memberships(org_id, status);

create trigger trg_org_memberships_updated_at
  before update on public.org_memberships
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Organization units (configurable hierarchy: committees, teams, chapters)
-- -----------------------------------------------------------------------------
create table public.org_units (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  parent_unit_id uuid,
  unit_type text not null default 'team',
  name text not null check (char_length(trim(name)) between 2 and 100),
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,62}$'),
  description text,
  is_archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, slug),
  foreign key (org_id, parent_unit_id) references public.org_units(org_id, id) on delete set null
);

create trigger trg_org_units_updated_at
  before update on public.org_units
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Configurable roles & granular permissions
-- -----------------------------------------------------------------------------
create table public.roles (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  key text not null check (key ~ '^[a-z][a-z0-9_]{1,48}$'),
  name text not null check (char_length(trim(name)) between 2 and 80),
  description text,
  is_system boolean not null default false,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, key)
);

create trigger trg_roles_updated_at
  before update on public.roles
  for each row execute function public.set_updated_at();

create table public.role_permissions (
  org_id uuid not null references public.organizations(id) on delete cascade,
  role_id uuid not null,
  permission_key text not null check (permission_key ~ '^[a-z]+(\.[a-z_]+)+$'),
  scope text not null default 'org' check (scope in ('org', 'unit')),
  created_at timestamptz not null default now(),
  primary key (role_id, permission_key),
  foreign key (org_id, role_id) references public.roles(org_id, id) on delete cascade
);

create table public.member_role_assignments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  membership_id uuid not null,
  role_id uuid not null,
  unit_id uuid,
  assigned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  unique nulls not distinct (membership_id, role_id, unit_id),
  foreign key (org_id, membership_id) references public.org_memberships(org_id, id) on delete cascade,
  foreign key (org_id, role_id) references public.roles(org_id, id) on delete cascade,
  foreign key (org_id, unit_id) references public.org_units(org_id, id) on delete cascade
);

create index idx_mra_org_membership on public.member_role_assignments(org_id, membership_id);

-- -----------------------------------------------------------------------------
-- Invitations (hashed token only — never store plaintext invite tokens)
-- -----------------------------------------------------------------------------
create table public.org_invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  role_id uuid not null,
  unit_id uuid,
  token_hash text not null unique,
  invited_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, role_id) references public.roles(org_id, id) on delete cascade,
  foreign key (org_id, unit_id) references public.org_units(org_id, id) on delete set null
);

-- -----------------------------------------------------------------------------
-- Append-only audit log
-- -----------------------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_audit_logs_org_created on public.audit_logs(org_id, created_at desc);

-- -----------------------------------------------------------------------------
-- RLS Helper Functions (SECURITY DEFINER with fixed search_path)
-- -----------------------------------------------------------------------------
create or replace function public.is_org_member(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.org_memberships m
    where m.org_id = target_org_id
      and m.user_id = auth.uid()
      and m.status = 'active'
  );
$$;

create or replace function public.has_org_permission(
  target_org_id uuid,
  perm_key text,
  target_unit_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.org_memberships m
    join public.member_role_assignments mra
      on mra.org_id = m.org_id and mra.membership_id = m.id
    join public.roles r
      on r.org_id = mra.org_id and r.id = mra.role_id
    left join public.role_permissions rp
      on rp.org_id = r.org_id and rp.role_id = r.id and rp.permission_key = perm_key
    where m.org_id = target_org_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and (
        r.is_admin = true
        or (
          rp.permission_key is not null
          and (
            rp.scope = 'org'
            or (
              rp.scope = 'unit'
              and target_unit_id is not null
              and (mra.unit_id is null or mra.unit_id = target_unit_id)
            )
          )
        )
      )
  );
$$;

create or replace function public.is_unit_member(target_org_id uuid, target_unit_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.org_memberships m
    join public.member_role_assignments mra
      on mra.org_id = m.org_id and mra.membership_id = m.id
    where m.org_id = target_org_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and mra.unit_id = target_unit_id
  );
$$;

-- -----------------------------------------------------------------------------
-- Enable Row-Level Security on ALL tables (deny by default)
-- -----------------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.org_memberships enable row level security;
alter table public.org_units enable row level security;
alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.member_role_assignments enable row level security;
alter table public.org_invitations enable row level security;
alter table public.audit_logs enable row level security;

-- Organizations
create policy organizations_select_member on public.organizations
  for select using (public.is_org_member(id));

create policy organizations_update_admin on public.organizations
  for update using (public.has_org_permission(id, 'org.manage'));

-- Profiles (own profile or fellow active org member)
create policy profiles_select_self_or_colleague on public.profiles
  for select using (
    id = auth.uid()
    or exists (
      select 1
      from public.org_memberships mine
      join public.org_memberships theirs on theirs.org_id = mine.org_id
      where mine.user_id = auth.uid()
        and mine.status = 'active'
        and theirs.user_id = profiles.id
    )
  );

create policy profiles_update_self on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Memberships
create policy memberships_select_member on public.org_memberships
  for select using (user_id = auth.uid() or public.is_org_member(org_id));

create policy memberships_insert_manager on public.org_memberships
  for insert with check (public.has_org_permission(org_id, 'member.manage'));

create policy memberships_update_self_or_manager on public.org_memberships
  for update using (
    user_id = auth.uid() or public.has_org_permission(org_id, 'member.manage')
  );

-- Org units
create policy units_select_member on public.org_units
  for select using (public.is_org_member(org_id));

create policy units_manage on public.org_units
  for all using (public.has_org_permission(org_id, 'unit.manage'))
  with check (public.has_org_permission(org_id, 'unit.manage'));

-- Roles & permissions
create policy roles_select_member on public.roles
  for select using (public.is_org_member(org_id));

create policy roles_manage on public.roles
  for all using (public.has_org_permission(org_id, 'role.manage'))
  with check (public.has_org_permission(org_id, 'role.manage'));

create policy role_permissions_select_member on public.role_permissions
  for select using (public.is_org_member(org_id));

create policy role_permissions_manage on public.role_permissions
  for all using (public.has_org_permission(org_id, 'role.manage'))
  with check (public.has_org_permission(org_id, 'role.manage'));

-- Member role assignments
create policy mra_select_member on public.member_role_assignments
  for select using (public.is_org_member(org_id));

create policy mra_manage on public.member_role_assignments
  for all using (public.has_org_permission(org_id, 'member.manage'))
  with check (public.has_org_permission(org_id, 'member.manage'));

-- Invitations
create policy invitations_select_manager on public.org_invitations
  for select using (public.has_org_permission(org_id, 'member.invite'));

create policy invitations_manage on public.org_invitations
  for all using (public.has_org_permission(org_id, 'member.invite'))
  with check (public.has_org_permission(org_id, 'member.invite'));

-- Audit logs (read-only for audit.read; insert only by active org members / server)
create policy audit_logs_select on public.audit_logs
  for select using (public.has_org_permission(org_id, 'audit.read'));

create policy audit_logs_insert on public.audit_logs
  for insert with check (public.is_org_member(org_id) and actor_user_id = auth.uid());
