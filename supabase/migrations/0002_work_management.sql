-- =============================================================================
-- 0002_work_management.sql
-- Configurable workflows, projects, and 3-dimension task model
-- (status, priority, and computed deadline_health remain strictly separate)
-- =============================================================================

create type public.lifecycle_category as enum (
  'backlog',
  'assigned',
  'accepted',
  'in_progress',
  'blocked',
  'under_review',
  'revision_required',
  'completed',
  'cancelled'
);

create type public.task_priority as enum ('critical', 'high', 'medium', 'low');

-- -----------------------------------------------------------------------------
-- Org-configurable workflow statuses mapped to internal lifecycle semantics
-- -----------------------------------------------------------------------------
create table public.workflow_statuses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  key text not null check (key ~ '^[a-z][a-z0-9_]{1,48}$'),
  label text not null check (char_length(trim(label)) between 1 and 60),
  lifecycle public.lifecycle_category not null,
  color_hex text not null default '#64748b' check (color_hex ~ '^#[0-9a-fA-F]{6}$'),
  sort_order integer not null default 0,
  requires_reason boolean not null default false,
  requires_evidence boolean not null default false,
  is_default boolean not null default false,
  is_terminal boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, key)
);

create trigger trg_workflow_statuses_updated_at
  before update on public.workflow_statuses
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Projects & milestones
-- -----------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  unit_id uuid,
  owner_membership_id uuid,
  title text not null check (char_length(trim(title)) between 2 and 140),
  summary text,
  state text not null default 'active' check (state in ('planned', 'active', 'on_hold', 'completed', 'archived')),
  target_start_at timestamptz,
  target_end_at timestamptz,
  risk_notes text,
  custom_fields jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, unit_id) references public.org_units(org_id, id) on delete set null,
  foreign key (org_id, owner_membership_id) references public.org_memberships(org_id, id) on delete set null
);

create index idx_projects_org_state on public.projects(org_id, state);

create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

create table public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null,
  title text not null check (char_length(trim(title)) between 2 and 120),
  description text,
  due_at timestamptz,
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, project_id) references public.projects(org_id, id) on delete cascade
);

-- -----------------------------------------------------------------------------
-- Tasks (strictly separates status_id, priority, and due_at / completed_at)
-- -----------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid,
  unit_id uuid,
  status_id uuid not null,
  priority public.task_priority not null default 'medium',
  title text not null check (char_length(trim(title)) between 2 and 180),
  description text,
  due_at timestamptz,
  completed_at timestamptz,
  blocker_note text,
  evidence_summary text,
  created_by_membership_id uuid,
  custom_fields jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, project_id) references public.projects(org_id, id) on delete set null,
  foreign key (org_id, unit_id) references public.org_units(org_id, id) on delete set null,
  foreign key (org_id, status_id) references public.workflow_statuses(org_id, id) on delete restrict,
  foreign key (org_id, created_by_membership_id) references public.org_memberships(org_id, id) on delete set null
);

create index idx_tasks_org_status on public.tasks(org_id, status_id);
create index idx_tasks_org_due on public.tasks(org_id, due_at) where completed_at is null;
create index idx_tasks_org_project on public.tasks(org_id, project_id);

create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

create table public.task_assignees (
  org_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null,
  membership_id uuid not null,
  assigned_at timestamptz not null default now(),
  primary key (task_id, membership_id),
  foreign key (org_id, task_id) references public.tasks(org_id, id) on delete cascade,
  foreign key (org_id, membership_id) references public.org_memberships(org_id, id) on delete cascade
);

create table public.task_subtasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null,
  title text not null check (char_length(trim(title)) between 1 and 180),
  is_done boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, task_id) references public.tasks(org_id, id) on delete cascade
);

create table public.task_dependencies (
  org_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null,
  depends_on_task_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (task_id, depends_on_task_id),
  check (task_id <> depends_on_task_id),
  foreign key (org_id, task_id) references public.tasks(org_id, id) on delete cascade,
  foreign key (org_id, depends_on_task_id) references public.tasks(org_id, id) on delete cascade
);

create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null,
  author_membership_id uuid,
  body text not null check (char_length(trim(body)) >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, task_id) references public.tasks(org_id, id) on delete cascade,
  foreign key (org_id, author_membership_id) references public.org_memberships(org_id, id) on delete set null
);

create table public.task_status_history (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null,
  from_status_id uuid,
  to_status_id uuid not null,
  changed_by_user_id uuid references auth.users(id) on delete set null,
  reason text,
  evidence_url text,
  created_at timestamptz not null default now(),
  foreign key (org_id, task_id) references public.tasks(org_id, id) on delete cascade,
  foreign key (org_id, from_status_id) references public.workflow_statuses(org_id, id) on delete set null,
  foreign key (org_id, to_status_id) references public.workflow_statuses(org_id, id) on delete restrict
);

create index idx_task_status_history_task on public.task_status_history(org_id, task_id, created_at desc);

create table public.task_attachments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null,
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  uploaded_by_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (storage_path like org_id::text || '/%'),
  foreign key (org_id, task_id) references public.tasks(org_id, id) on delete cascade
);

-- Reusable SOP / runbook templates spawning tasks with relative due offsets
create table public.task_templates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 120),
  description text,
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id)
);

-- -----------------------------------------------------------------------------
-- Row-Level Security
-- -----------------------------------------------------------------------------
alter table public.workflow_statuses enable row level security;
alter table public.projects enable row level security;
alter table public.project_milestones enable row level security;
alter table public.tasks enable row level security;
alter table public.task_assignees enable row level security;
alter table public.task_subtasks enable row level security;
alter table public.task_dependencies enable row level security;
alter table public.task_comments enable row level security;
alter table public.task_status_history enable row level security;
alter table public.task_attachments enable row level security;
alter table public.task_templates enable row level security;

create policy ws_select_member on public.workflow_statuses
  for select using (public.is_org_member(org_id));
create policy ws_manage on public.workflow_statuses
  for all using (public.has_org_permission(org_id, 'workflow.manage'))
  with check (public.has_org_permission(org_id, 'workflow.manage'));

create policy projects_select_member on public.projects
  for select using (public.has_org_permission(org_id, 'project.read', unit_id) or public.is_org_member(org_id));
create policy projects_manage on public.projects
  for all using (public.has_org_permission(org_id, 'project.manage', unit_id))
  with check (public.has_org_permission(org_id, 'project.manage', unit_id));

create policy milestones_select_member on public.project_milestones
  for select using (public.is_org_member(org_id));
create policy milestones_manage on public.project_milestones
  for all using (public.has_org_permission(org_id, 'project.manage'))
  with check (public.has_org_permission(org_id, 'project.manage'));

create policy tasks_select_member on public.tasks
  for select using (public.is_org_member(org_id));
create policy tasks_insert_creator on public.tasks
  for insert with check (public.has_org_permission(org_id, 'task.create', unit_id));
create policy tasks_update_authorized on public.tasks
  for update using (
    public.has_org_permission(org_id, 'task.assign', unit_id)
    or public.has_org_permission(org_id, 'task.review', unit_id)
    or exists (
      select 1
      from public.task_assignees ta
      join public.org_memberships m
        on m.org_id = ta.org_id and m.id = ta.membership_id
      where ta.org_id = tasks.org_id
        and ta.task_id = tasks.id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );
create policy tasks_delete_manager on public.tasks
  for delete using (public.has_org_permission(org_id, 'task.assign', unit_id));

create policy task_assignees_select on public.task_assignees
  for select using (public.is_org_member(org_id));
create policy task_assignees_manage on public.task_assignees
  for all using (public.has_org_permission(org_id, 'task.assign'))
  with check (public.has_org_permission(org_id, 'task.assign'));

create policy task_subtasks_select on public.task_subtasks
  for select using (public.is_org_member(org_id));
create policy task_subtasks_write on public.task_subtasks
  for all using (public.is_org_member(org_id))
  with check (public.is_org_member(org_id));

create policy task_dependencies_select on public.task_dependencies
  for select using (public.is_org_member(org_id));
create policy task_dependencies_manage on public.task_dependencies
  for all using (public.has_org_permission(org_id, 'task.assign'))
  with check (public.has_org_permission(org_id, 'task.assign'));

create policy task_comments_select on public.task_comments
  for select using (public.is_org_member(org_id));
create policy task_comments_insert on public.task_comments
  for insert with check (public.is_org_member(org_id));

create policy task_history_select on public.task_status_history
  for select using (public.is_org_member(org_id));
create policy task_history_insert on public.task_status_history
  for insert with check (public.is_org_member(org_id) and changed_by_user_id = auth.uid());

create policy task_attachments_select on public.task_attachments
  for select using (public.is_org_member(org_id));
create policy task_attachments_insert on public.task_attachments
  for insert with check (public.is_org_member(org_id) and uploaded_by_user_id = auth.uid());

create policy task_templates_select on public.task_templates
  for select using (public.is_org_member(org_id));
create policy task_templates_manage on public.task_templates
  for all using (public.has_org_permission(org_id, 'workflow.manage'))
  with check (public.has_org_permission(org_id, 'workflow.manage'));
