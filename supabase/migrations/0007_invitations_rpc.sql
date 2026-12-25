-- =============================================================================
-- 0007_invitations_rpc.sql
-- Safe invite acceptance RPC (validates hashed token, expiry, revocation)
-- =============================================================================

create or replace function public.accept_org_invitation(p_token_hash text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_inv public.org_invitations%rowtype;
  v_membership_id uuid;
  v_org_slug text;
begin
  if v_user_id is null then
    raise exception 'Authentication required to accept an invitation';
  end if;

  if p_token_hash is null or char_length(p_token_hash) < 32 then
    raise exception 'Invalid invitation token';
  end if;

  select * into v_inv
  from public.org_invitations
  where token_hash = p_token_hash
    and accepted_at is null
    and revoked_at is null
    and expires_at > now()
  limit 1;

  if not found then
    raise exception 'Invitation is invalid, expired, or already used';
  end if;

  -- Ensure profile exists
  insert into public.profiles (id, email, full_name)
  select u.id, coalesce(u.email, ''), coalesce(u.raw_user_meta_data ->> 'full_name', split_part(coalesce(u.email, ''), '@', 1))
  from auth.users u
  where u.id = v_user_id
  on conflict (id) do nothing;

  -- Create or activate membership
  insert into public.org_memberships (org_id, user_id, status)
  values (v_inv.org_id, v_user_id, 'active')
  on conflict (org_id, user_id) do update
    set status = 'active'
  returning id into v_membership_id;

  -- Assign invited role (optionally unit-scoped)
  insert into public.member_role_assignments (org_id, membership_id, role_id, unit_id, assigned_by)
  values (v_inv.org_id, v_membership_id, v_inv.role_id, v_inv.unit_id, v_inv.invited_by)
  on conflict do nothing;

  update public.org_invitations
  set accepted_at = now()
  where id = v_inv.id;

  select slug into v_org_slug from public.organizations where id = v_inv.org_id;

  insert into public.audit_logs (org_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    v_inv.org_id,
    v_user_id,
    'member.invitation_accepted',
    'org_invitation',
    v_inv.id,
    jsonb_build_object('email', v_inv.email)
  );

  return v_org_slug;
end;
$$;

revoke all on function public.accept_org_invitation(text) from public, anon;
grant execute on function public.accept_org_invitation(text) to authenticated;
