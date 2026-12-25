-- =============================================================================
-- 0010_invite_preview_and_strict_accept.sql
-- Safe invite preview RPC, email delivery tracking, strict email match, and
-- inviter notification on acceptance.
-- =============================================================================

alter table public.org_invitations
  add column if not exists last_sent_at timestamptz,
  add column if not exists delivery_status text not null default 'pending_manual'
    check (delivery_status in ('sent', 'pending_manual', 'failed'));

-- -----------------------------------------------------------------------------
-- Safe token-gated preview RPC for /invite/[token]
-- Returns non-sensitive metadata so recipients see the org, role, chapter, and
-- exact invited email before signing in or creating an account.
-- -----------------------------------------------------------------------------
create or replace function public.get_org_invitation_preview(p_token_hash text)
returns table (
  status text,
  org_name text,
  org_slug text,
  brand_color text,
  role_name text,
  unit_name text,
  invited_email text,
  expires_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_inv public.org_invitations%rowtype;
  v_status text;
begin
  if p_token_hash is null or char_length(p_token_hash) < 32 then
    return query select 'not_found'::text, null::text, null::text, null::text, null::text, null::text, null::text, null::timestamptz;
    return;
  end if;

  select * into v_inv
  from public.org_invitations
  where token_hash = p_token_hash
  limit 1;

  if not found then
    return query select 'not_found'::text, null::text, null::text, null::text, null::text, null::text, null::text, null::timestamptz;
    return;
  end if;

  if v_inv.accepted_at is not null then
    v_status := 'accepted';
  elsif v_inv.revoked_at is not null then
    v_status := 'revoked';
  elsif v_inv.expires_at <= now() then
    v_status := 'expired';
  else
    v_status := 'valid';
  end if;

  return query
    select
      v_status,
      o.name,
      o.slug,
      o.brand_color,
      r.name,
      u.name,
      v_inv.email,
      v_inv.expires_at
    from public.organizations o
    join public.roles r on r.org_id = o.id and r.id = v_inv.role_id
    left join public.org_units u on u.org_id = o.id and u.id = v_inv.unit_id
    where o.id = v_inv.org_id
    limit 1;
end;
$$;

revoke all on function public.get_org_invitation_preview(text) from public;
grant execute on function public.get_org_invitation_preview(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Strict invite acceptance RPC (enforces exact email match + notifies inviter)
-- -----------------------------------------------------------------------------
create or replace function public.accept_org_invitation(p_token_hash text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_user_email text;
  v_inv public.org_invitations%rowtype;
  v_membership_id uuid;
  v_org_slug text;
  v_role_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required to accept an invitation';
  end if;

  if p_token_hash is null or char_length(p_token_hash) < 32 then
    raise exception 'Invalid invitation token';
  end if;

  select lower(coalesce(u.email, '')) into v_user_email
  from auth.users u
  where u.id = v_user_id;

  select * into v_inv
  from public.org_invitations
  where token_hash = p_token_hash
    and accepted_at is null
    and revoked_at is null
    and expires_at > now()
  limit 1;

  if not found then
    raise exception 'Invitation is invalid, expired, revoked, or already used';
  end if;

  if v_user_email = '' or v_user_email <> lower(v_inv.email) then
    raise exception 'This invitation was sent to %. Please sign in with that exact account to accept.', v_inv.email;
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
  select name into v_role_name from public.roles where org_id = v_inv.org_id and id = v_inv.role_id;

  insert into public.audit_logs (org_id, actor_user_id, action, entity_type, entity_id, metadata)
  values (
    v_inv.org_id,
    v_user_id,
    'member.invitation_accepted',
    'org_invitation',
    v_inv.id,
    jsonb_build_object('email', v_inv.email, 'role_id', v_inv.role_id, 'unit_id', v_inv.unit_id)
  );

  if v_inv.invited_by is not null and v_inv.invited_by <> v_user_id then
    insert into public.notifications (org_id, recipient_user_id, title, body, link_path)
    values (
      v_inv.org_id,
      v_inv.invited_by,
      'Invitation accepted',
      v_inv.email || ' joined as ' || coalesce(v_role_name, 'Member') || '.',
      '/org/' || v_org_slug || '/members'
    );
  end if;

  return v_org_slug;
end;
$$;

revoke all on function public.accept_org_invitation(text) from public, anon;
grant execute on function public.accept_org_invitation(text) to authenticated;
