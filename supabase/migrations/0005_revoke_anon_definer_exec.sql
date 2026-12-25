-- =============================================================================
-- 0005_revoke_anon_definer_exec.sql
-- Tighten EXECUTE privileges on SECURITY DEFINER functions (advisor 0028/0029)
-- =============================================================================

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.bootstrap_organization(text, text, text, text, text, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.bootstrap_organization(text, text, text, text, text, jsonb, jsonb, jsonb, jsonb) to authenticated;

revoke all on function public.is_org_member(uuid) from public, anon;
grant execute on function public.is_org_member(uuid) to authenticated;

revoke all on function public.has_org_permission(uuid, text, uuid) from public, anon;
grant execute on function public.has_org_permission(uuid, text, uuid) to authenticated;

revoke all on function public.is_unit_member(uuid, uuid) from public, anon;
grant execute on function public.is_unit_member(uuid, uuid) to authenticated;
