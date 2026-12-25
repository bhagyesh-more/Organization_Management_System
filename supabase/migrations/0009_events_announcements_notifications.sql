-- =============================================================================
-- 0009_events_announcements_notifications.sql
-- Phase 3 Events & Activities, Module 5.10 Announcements & In-App Notifications
-- Composite FKs (org_id, id) + strict RLS on every table
-- =============================================================================

create type public.event_state as enum ('draft', 'planned', 'open', 'completed', 'cancelled');

create table public.events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  unit_id uuid,
  project_id uuid,
  title text not null check (char_length(trim(title)) between 2 and 160),
  description text not null default '',
  location text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  capacity integer check (capacity is null or capacity > 0),
  state public.event_state not null default 'planned',
  post_event_report text,
  created_by_membership_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, unit_id) references public.org_units(org_id, id) on delete set null,
  foreign key (org_id, project_id) references public.projects(org_id, id) on delete set null,
  foreign key (org_id, created_by_membership_id) references public.org_memberships(org_id, id) on delete set null
);

create index idx_events_org_starts on public.events(org_id, starts_at desc);

create trigger trg_events_updated_at
  before update on public.events
  for each row execute function public.set_updated_at();

create table public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null,
  membership_id uuid,
  attendee_name text not null check (char_length(trim(attendee_name)) between 1 and 120),
  attendee_email text not null,
  checked_in_at timestamptz,
  registered_at timestamptz not null default now(),
  unique (org_id, id),
  unique (event_id, attendee_email),
  foreign key (org_id, event_id) references public.events(org_id, id) on delete cascade,
  foreign key (org_id, membership_id) references public.org_memberships(org_id, id) on delete set null
);

create table public.event_feedback (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null,
  membership_id uuid,
  rating integer not null check (rating between 1 and 5),
  comments text not null default '',
  submitted_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, event_id) references public.events(org_id, id) on delete cascade,
  foreign key (org_id, membership_id) references public.org_memberships(org_id, id) on delete set null
);

create table public.event_certificates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null,
  registration_id uuid not null,
  recipient_name text not null,
  certificate_code text not null unique,
  issued_by_user_id uuid references auth.users(id) on delete set null,
  issued_at timestamptz not null default now(),
  unique (org_id, id),
  unique (event_id, registration_id),
  foreign key (org_id, event_id) references public.events(org_id, id) on delete cascade,
  foreign key (org_id, registration_id) references public.event_registrations(org_id, id) on delete cascade
);

-- Module 5.10: Announcements & In-App Notifications
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  unit_id uuid,
  title text not null check (char_length(trim(title)) between 2 and 160),
  body text not null check (char_length(trim(body)) >= 1),
  is_pinned boolean not null default false,
  author_membership_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, unit_id) references public.org_units(org_id, id) on delete set null,
  foreign key (org_id, author_membership_id) references public.org_memberships(org_id, id) on delete set null
);

create index idx_announcements_org_created on public.announcements(org_id, is_pinned desc, created_at desc);

create trigger trg_announcements_updated_at
  before update on public.announcements
  for each row execute function public.set_updated_at();

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null default '',
  link_path text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_notifications_user_unread on public.notifications(recipient_user_id, org_id, read_at);

-- -----------------------------------------------------------------------------
-- Row-Level Security (deny by default)
-- -----------------------------------------------------------------------------
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
alter table public.event_feedback enable row level security;
alter table public.event_certificates enable row level security;
alter table public.announcements enable row level security;
alter table public.notifications enable row level security;

create policy events_select_member on public.events
  for select using (public.is_org_member(org_id));
create policy events_manage on public.events
  for all using (public.has_org_permission(org_id, 'project.manage', unit_id))
  with check (public.has_org_permission(org_id, 'project.manage', unit_id));

create policy event_reg_select on public.event_registrations
  for select using (public.is_org_member(org_id));
create policy event_reg_insert on public.event_registrations
  for insert with check (public.is_org_member(org_id));
create policy event_reg_update on public.event_registrations
  for update using (public.has_org_permission(org_id, 'project.manage'));

create policy event_feedback_select on public.event_feedback
  for select using (public.is_org_member(org_id));
create policy event_feedback_insert on public.event_feedback
  for insert with check (public.is_org_member(org_id));

create policy event_certs_select on public.event_certificates
  for select using (public.is_org_member(org_id));
create policy event_certs_manage on public.event_certificates
  for all using (public.has_org_permission(org_id, 'project.manage'))
  with check (public.has_org_permission(org_id, 'project.manage'));

create policy announcements_select on public.announcements
  for select using (public.is_org_member(org_id));
create policy announcements_write on public.announcements
  for all using (public.has_org_permission(org_id, 'doc.write', unit_id))
  with check (public.has_org_permission(org_id, 'doc.write', unit_id));

create policy notifications_select_own on public.notifications
  for select using (recipient_user_id = auth.uid());
create policy notifications_update_own on public.notifications
  for update using (recipient_user_id = auth.uid())
  with check (recipient_user_id = auth.uid());
create policy notifications_insert_member on public.notifications
  for insert with check (public.is_org_member(org_id));
