-- =============================================================================
-- 0006_public_verify_rpc.sql
-- Read-only public proof lookup for opt-in verified Contribution Passport entries
-- Exposes ONLY sanitized claim fields — never private member emails, tasks, or docs.
-- =============================================================================

create or replace function public.verify_contribution_token(p_token text)
returns table (
  org_name text,
  org_slug text,
  member_name text,
  category_name text,
  title text,
  summary text,
  hours_contributed numeric,
  occurred_on date,
  verified_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    o.name as org_name,
    o.slug as org_slug,
    coalesce(nullif(trim(p.full_name), ''), 'Verified Member') as member_name,
    cc.name as category_name,
    c.title,
    c.summary,
    c.hours_contributed,
    c.occurred_on,
    c.verified_at
  from public.contributions c
  join public.organizations o on o.id = c.org_id
  join public.org_memberships m on m.org_id = c.org_id and m.id = c.membership_id
  left join public.profiles p on p.id = m.user_id
  join public.contribution_categories cc on cc.org_id = c.org_id and cc.id = c.category_id
  where c.public_verify_token = p_token
    and c.verification_status = 'verified'
    and p_token is not null
    and char_length(p_token) >= 24
  limit 1;
$$;

revoke all on function public.verify_contribution_token(text) from public;
grant execute on function public.verify_contribution_token(text) to anon, authenticated;
