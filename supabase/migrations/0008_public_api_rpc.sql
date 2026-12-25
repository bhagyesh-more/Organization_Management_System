-- =============================================================================
-- 0008_public_api_rpc.sql
-- Controlled read-only public website API lookup (never exposes internal DB!)
-- Authenticates via hashed org_api_tokens and returns ONLY published items.
-- =============================================================================

create or replace function public.get_published_public_items(
  p_org_slug text,
  p_resource_type text,
  p_token_hash text
)
returns table (
  id uuid,
  slug text,
  title text,
  resource_type text,
  public_payload jsonb,
  published_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_token_id uuid;
begin
  if p_token_hash is null or char_length(p_token_hash) < 32 then
    return;
  end if;

  if p_resource_type not in ('announcement', 'event', 'achievement') then
    return;
  end if;

  select o.id into v_org_id
  from public.organizations o
  where o.slug = p_org_slug
    and o.is_active = true
  limit 1;

  if v_org_id is null then
    return;
  end if;

  select t.id into v_token_id
  from public.org_api_tokens t
  where t.org_id = v_org_id
    and t.token_hash = p_token_hash
    and t.revoked_at is null
    and 'public:read' = any(t.scopes)
  limit 1;

  if v_token_id is null then
    return;
  end if;

  return query
    select
      q.id,
      q.slug,
      q.title,
      q.resource_type,
      q.public_payload,
      q.published_at
    from public.org_publish_queue q
    where q.org_id = v_org_id
      and q.resource_type = p_resource_type
      and q.state = 'published'
    order by q.published_at desc nulls last, q.created_at desc
    limit 100;
end;
$$;

revoke all on function public.get_published_public_items(text, text, text) from public;
grant execute on function public.get_published_public_items(text, text, text) to anon, authenticated;

-- Also verify an API token exists cleanly (for 401 vs 200 [] distinction)
create or replace function public.verify_public_api_token(
  p_org_slug text,
  p_token_hash text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.org_api_tokens t
    join public.organizations o on o.id = t.org_id
    where o.slug = p_org_slug
      and o.is_active = true
      and t.token_hash = p_token_hash
      and t.revoked_at is null
      and 'public:read' = any(t.scopes)
  );
$$;

revoke all on function public.verify_public_api_token(text, text) from public;
grant execute on function public.verify_public_api_token(text, text) to anon, authenticated;
