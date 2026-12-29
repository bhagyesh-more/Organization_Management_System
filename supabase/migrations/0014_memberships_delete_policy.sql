-- =============================================================================
-- 0014_memberships_delete_policy.sql
-- Allow managers with member.manage to remove other members from an organization.
-- Self-removal is blocked at RLS (use Organization Manager transfer/step-down).
-- =============================================================================

drop policy if exists memberships_delete_manager on public.org_memberships;
create policy memberships_delete_manager on public.org_memberships
  for delete using (
    public.has_org_permission(org_id, 'member.manage')
    and user_id <> (select auth.uid())
  );
