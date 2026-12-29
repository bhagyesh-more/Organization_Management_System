-- =============================================================================
-- 0012_rls_initplan_and_indexes.sql
-- Hardening: restrict oms-logos to raster images (no raw SVG XSS), wrap
-- auth.uid() as (select auth.uid()) in hot RLS policies, and add covering FK
-- indexes for fast multi-tenant queries at scale.
-- =============================================================================

-- Block raw SVG in oms-logos bucket to eliminate stored SVG script XSS risk
update storage.buckets
set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
where id = 'oms-logos';

-- High-value covering indexes for composite (org_id, ...) foreign keys
create index if not exists idx_mra_org_role on public.member_role_assignments(org_id, role_id);
create index if not exists idx_mra_org_unit on public.member_role_assignments(org_id, unit_id);
create index if not exists idx_role_permissions_org_role on public.role_permissions(org_id, role_id);
create index if not exists idx_org_invitations_org_role on public.org_invitations(org_id, role_id);
create index if not exists idx_org_invitations_org_unit on public.org_invitations(org_id, unit_id);
create index if not exists idx_org_units_org_parent on public.org_units(org_id, parent_unit_id);
create index if not exists idx_projects_org_unit on public.projects(org_id, unit_id);
create index if not exists idx_tasks_org_unit on public.tasks(org_id, unit_id);
create index if not exists idx_tasks_org_project on public.tasks(org_id, project_id);
create index if not exists idx_task_assignees_org_task on public.task_assignees(org_id, task_id);
create index if not exists idx_task_assignees_org_member on public.task_assignees(org_id, membership_id);
create index if not exists idx_documents_org_unit on public.documents(org_id, unit_id);
create index if not exists idx_contributions_org_unit on public.contributions(org_id, unit_id);
create index if not exists idx_handovers_org_unit on public.handovers(org_id, unit_id);
create index if not exists idx_events_org_unit on public.events(org_id, unit_id);
create index if not exists idx_announcements_org_unit on public.announcements(org_id, unit_id);
create index if not exists idx_notifications_org on public.notifications(org_id);

-- Fix auth_rls_initplan warnings: evaluate auth.uid() once per statement
drop policy if exists profiles_select_self_or_colleague on public.profiles;
create policy profiles_select_self_or_colleague on public.profiles
  for select using (
    id = (select auth.uid())
    or exists (
      select 1
      from public.org_memberships mine
      join public.org_memberships theirs on theirs.org_id = mine.org_id
      where mine.user_id = (select auth.uid())
        and mine.status = 'active'
        and theirs.user_id = profiles.id
    )
  );

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists memberships_select_member on public.org_memberships;
create policy memberships_select_member on public.org_memberships
  for select using (user_id = (select auth.uid()) or public.is_org_member(org_id));

drop policy if exists memberships_update_self_or_manager on public.org_memberships;
create policy memberships_update_self_or_manager on public.org_memberships
  for update using (
    user_id = (select auth.uid()) or public.has_org_permission(org_id, 'member.manage')
  );

drop policy if exists audit_logs_insert on public.audit_logs;
create policy audit_logs_insert on public.audit_logs
  for insert with check (public.is_org_member(org_id) and actor_user_id = (select auth.uid()));

drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select using (recipient_user_id = (select auth.uid()) and public.is_org_member(org_id));

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update using (recipient_user_id = (select auth.uid()) and public.is_org_member(org_id));
