-- =============================================================================
-- 0013_chat_realtime.sql
-- Real-Time Organization Chat (Phase 1 + Phase 2):
--   Channels (org_general, org_announcements, unit, project, group, dm)
--   Strict DM privacy (even org managers cannot read others' 1-on-1 DMs)
--   Messages, threaded replies, edits/soft-deletes, pins, attachments (private bucket)
--   Emoji reactions, in-channel polls & votes, unread tracking
--   Supabase Realtime publication + covering composite FK indexes + (select auth.uid()) RLS
-- =============================================================================

do $$
begin
  if not exists (select 1 from pg_type where typname = 'chat_channel_kind' and typnamespace = 'public'::regnamespace) then
    create type public.chat_channel_kind as enum (
      'org_general',
      'org_announcements',
      'unit',
      'project',
      'group',
      'dm'
    );
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 1. Core tables
-- -----------------------------------------------------------------------------
create table if not exists public.chat_channels (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  kind public.chat_channel_kind not null,
  name text not null check (char_length(trim(name)) between 1 and 80),
  slug text,
  description text not null default '' check (char_length(description) <= 300),
  unit_id uuid,
  project_id uuid,
  dm_pair_key text,
  is_read_only boolean not null default false,
  is_archived boolean not null default false,
  created_by_user_id uuid references auth.users(id) on delete set null,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, slug),
  unique (org_id, dm_pair_key),
  foreign key (org_id, unit_id) references public.org_units(org_id, id) on delete cascade,
  foreign key (org_id, project_id) references public.projects(org_id, id) on delete cascade
);

create index if not exists idx_chat_channels_org_kind on public.chat_channels(org_id, kind, is_archived);
create index if not exists idx_chat_channels_org_unit on public.chat_channels(org_id, unit_id) where unit_id is not null;
create index if not exists idx_chat_channels_org_project on public.chat_channels(org_id, project_id) where project_id is not null;
create index if not exists idx_chat_channels_org_last_msg on public.chat_channels(org_id, last_message_at desc nulls last);

drop trigger if exists trg_chat_channels_updated_at on public.chat_channels;
create trigger trg_chat_channels_updated_at
  before update on public.chat_channels
  for each row execute function public.set_updated_at();

create table if not exists public.chat_channel_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  channel_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  membership_id uuid not null,
  role text not null default 'member' check (role in ('owner', 'moderator', 'member')),
  last_read_at timestamptz not null default now(),
  muted boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (channel_id, user_id),
  foreign key (org_id, channel_id) references public.chat_channels(org_id, id) on delete cascade,
  foreign key (org_id, membership_id) references public.org_memberships(org_id, id) on delete cascade
);

create index if not exists idx_chat_channel_members_org_user on public.chat_channel_members(org_id, user_id);
create index if not exists idx_chat_channel_members_org_channel on public.chat_channel_members(org_id, channel_id);
create index if not exists idx_chat_channel_members_org_member on public.chat_channel_members(org_id, membership_id);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  channel_id uuid not null,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  sender_membership_id uuid,
  body text not null default '' check (char_length(body) <= 4000),
  reply_to_message_id uuid,
  mentioned_user_ids uuid[] not null default '{}'::uuid[],
  attachment_path text,
  attachment_name text,
  attachment_mime text,
  attachment_size integer check (attachment_size is null or (attachment_size > 0 and attachment_size <= 5242880)),
  pinned_at timestamptz,
  pinned_by_user_id uuid references auth.users(id) on delete set null,
  edited_at timestamptz,
  deleted_at timestamptz,
  linked_task_id uuid,
  linked_doc_id uuid,
  search_vector tsvector generated always as (
    to_tsvector('english', coalesce(body, '') || ' ' || coalesce(attachment_name, ''))
  ) stored,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, channel_id) references public.chat_channels(org_id, id) on delete cascade,
  foreign key (org_id, sender_membership_id) references public.org_memberships(org_id, id) on delete set null,
  foreign key (org_id, reply_to_message_id) references public.chat_messages(org_id, id) on delete set null,
  foreign key (org_id, linked_task_id) references public.tasks(org_id, id) on delete set null,
  foreign key (org_id, linked_doc_id) references public.documents(org_id, id) on delete set null
);

create index if not exists idx_chat_messages_channel_created on public.chat_messages(channel_id, created_at desc);
create index if not exists idx_chat_messages_org_channel on public.chat_messages(org_id, channel_id);
create index if not exists idx_chat_messages_org_reply on public.chat_messages(org_id, reply_to_message_id) where reply_to_message_id is not null;
create index if not exists idx_chat_messages_org_pinned on public.chat_messages(channel_id, pinned_at desc) where pinned_at is not null and deleted_at is null;
create index if not exists idx_chat_messages_org_task on public.chat_messages(org_id, linked_task_id) where linked_task_id is not null;
create index if not exists idx_chat_messages_org_doc on public.chat_messages(org_id, linked_doc_id) where linked_doc_id is not null;
create index if not exists idx_chat_messages_org_sender on public.chat_messages(org_id, sender_membership_id);
create index if not exists idx_chat_messages_fts on public.chat_messages using gin(search_vector);

create table if not exists public.chat_message_reactions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  channel_id uuid not null,
  message_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (char_length(trim(emoji)) between 1 and 16),
  created_at timestamptz not null default now(),
  unique (message_id, user_id, emoji),
  foreign key (org_id, channel_id) references public.chat_channels(org_id, id) on delete cascade,
  foreign key (org_id, message_id) references public.chat_messages(org_id, id) on delete cascade
);

create index if not exists idx_chat_reactions_channel on public.chat_message_reactions(channel_id, message_id);
create index if not exists idx_chat_reactions_org_msg on public.chat_message_reactions(org_id, message_id);

create table if not exists public.chat_polls (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  channel_id uuid not null,
  message_id uuid not null unique,
  question text not null check (char_length(trim(question)) between 2 and 240),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 10),
  allow_multiple boolean not null default false,
  closed_at timestamptz,
  created_by_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, channel_id) references public.chat_channels(org_id, id) on delete cascade,
  foreign key (org_id, message_id) references public.chat_messages(org_id, id) on delete cascade
);

create index if not exists idx_chat_polls_channel on public.chat_polls(channel_id);
create index if not exists idx_chat_polls_org_msg on public.chat_polls(org_id, message_id);

create table if not exists public.chat_poll_votes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  channel_id uuid not null,
  poll_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  option_id text not null check (char_length(trim(option_id)) between 1 and 64),
  created_at timestamptz not null default now(),
  unique (poll_id, user_id, option_id),
  foreign key (org_id, channel_id) references public.chat_channels(org_id, id) on delete cascade,
  foreign key (org_id, poll_id) references public.chat_polls(org_id, id) on delete cascade
);

create index if not exists idx_chat_poll_votes_channel on public.chat_poll_votes(channel_id, poll_id);
create index if not exists idx_chat_poll_votes_org_poll on public.chat_poll_votes(org_id, poll_id);

-- -----------------------------------------------------------------------------
-- 2. Backfill chat.read / chat.send / chat.create_group on existing roles
--    (admin roles already hold all permissions automatically via is_admin)
-- -----------------------------------------------------------------------------
insert into public.role_permissions (org_id, role_id, permission_key, scope)
select r.org_id, r.id, perm.key, 'org'
from public.roles r
cross join (values ('chat.read'), ('chat.send'), ('chat.create_group')) as perm(key)
where r.is_admin = false
  and r.key not like 'auditor%'
on conflict (role_id, permission_key) do nothing;

-- -----------------------------------------------------------------------------
-- 3. Security helper functions (SECURITY DEFINER, STABLE, fixed search_path)
-- -----------------------------------------------------------------------------
create or replace function public.can_access_chat_channel(target_channel_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_channel public.chat_channels%rowtype;
begin
  if v_uid is null then
    return false;
  end if;

  select * into v_channel
  from public.chat_channels
  where id = target_channel_id;

  if not found then
    return false;
  end if;

  if not public.is_org_member(v_channel.org_id) then
    return false;
  end if;

  -- Strictly private DMs and custom groups: ONLY explicit participants (not even admins)
  if v_channel.kind in ('dm', 'group') then
    return exists (
      select 1
      from public.chat_channel_members m
      where m.channel_id = v_channel.id
        and m.user_id = v_uid
    );
  end if;

  -- Org-wide & project channels: all active members with chat.read (or fallback if no explicit deny)
  if v_channel.kind in ('org_general', 'org_announcements', 'project') then
    return true;
  end if;

  -- Unit / chapter channels: unit members, unit managers, or chat moderators
  if v_channel.kind = 'unit' then
    return v_channel.unit_id is null
      or public.is_unit_member(v_channel.org_id, v_channel.unit_id)
      or public.has_org_permission(v_channel.org_id, 'chat.moderate')
      or public.has_org_permission(v_channel.org_id, 'unit.manage');
  end if;

  return false;
end;
$$;

create or replace function public.can_post_chat_channel(target_channel_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_channel public.chat_channels%rowtype;
begin
  if not public.can_access_chat_channel(target_channel_id) then
    return false;
  end if;

  select * into v_channel
  from public.chat_channels
  where id = target_channel_id;

  if not found or v_channel.is_archived then
    return false;
  end if;

  -- Read-only channels (e.g., #announcements) require chat.moderate / admin
  if v_channel.is_read_only then
    return public.has_org_permission(v_channel.org_id, 'chat.moderate', v_channel.unit_id);
  end if;

  -- 1-on-1 DMs are always open to the 2 active participants
  if v_channel.kind = 'dm' then
    return true;
  end if;

  return public.has_org_permission(v_channel.org_id, 'chat.send', v_channel.unit_id);
end;
$$;

create or replace function public.can_moderate_chat_channel(target_channel_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_channel public.chat_channels%rowtype;
begin
  if v_uid is null then
    return false;
  end if;

  select * into v_channel
  from public.chat_channels
  where id = target_channel_id;

  if not found or not public.is_org_member(v_channel.org_id) then
    return false;
  end if;

  -- Never grant third-party moderation on private DMs
  if v_channel.kind = 'dm' then
    return false;
  end if;

  if v_channel.kind = 'group' then
    return exists (
      select 1
      from public.chat_channel_members m
      where m.channel_id = v_channel.id
        and m.user_id = v_uid
        and m.role in ('owner', 'moderator')
    );
  end if;

  return public.has_org_permission(v_channel.org_id, 'chat.moderate', v_channel.unit_id);
end;
$$;

revoke execute on function public.can_access_chat_channel(uuid) from public, anon;
revoke execute on function public.can_post_chat_channel(uuid) from public, anon;
revoke execute on function public.can_moderate_chat_channel(uuid) from public, anon;
grant execute on function public.can_access_chat_channel(uuid) to authenticated;
grant execute on function public.can_post_chat_channel(uuid) to authenticated;
grant execute on function public.can_moderate_chat_channel(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Triggers (last_message_at + immutable message routing fields)
-- -----------------------------------------------------------------------------
create or replace function public.trg_chat_messages_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.chat_channels
  set last_message_at = greatest(coalesce(last_message_at, new.created_at), new.created_at)
  where id = new.channel_id and org_id = new.org_id;
  return new;
end;
$$;

drop trigger if exists trg_chat_messages_bump_channel on public.chat_messages;
create trigger trg_chat_messages_bump_channel
  after insert on public.chat_messages
  for each row execute function public.trg_chat_messages_after_insert();

create or replace function public.trg_chat_messages_guard_immutable()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.org_id <> old.org_id
     or new.channel_id <> old.channel_id
     or new.sender_user_id <> old.sender_user_id then
    raise exception 'Cannot change message org, channel, or sender.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_chat_messages_immutable on public.chat_messages;
create trigger trg_chat_messages_immutable
  before update on public.chat_messages
  for each row execute function public.trg_chat_messages_guard_immutable();

-- Auto-create channel when a new non-archived unit is inserted
create or replace function public.trg_org_units_create_chat_channel()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not new.is_archived then
    insert into public.chat_channels (org_id, kind, name, slug, description, unit_id, is_read_only)
    values (
      new.org_id,
      'unit',
      left(new.name, 80),
      'unit-' || left(new.id::text, 8),
      coalesce(left(new.description, 300), 'Chapter / team channel'),
      new.id,
      false
    )
    on conflict (org_id, slug) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_org_units_chat_channel on public.org_units;
create trigger trg_org_units_chat_channel
  after insert on public.org_units
  for each row execute function public.trg_org_units_create_chat_channel();

-- -----------------------------------------------------------------------------
-- 5. Safe RPCs for channel provisioning & unread counts
-- -----------------------------------------------------------------------------
create or replace function public.ensure_org_chat_channels(target_org_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_org_member(target_org_id) then
    raise exception 'Unauthorized';
  end if;

  insert into public.chat_channels (org_id, kind, name, slug, description, is_read_only)
  values
    (target_org_id, 'org_general', 'general', 'general', 'Organization-wide discussions and updates', false),
    (target_org_id, 'org_announcements', 'announcements', 'announcements', 'Official announcements (moderators & managers post)', true)
  on conflict (org_id, slug) do nothing;

  insert into public.chat_channels (org_id, kind, name, slug, description, unit_id, is_read_only)
  select
    u.org_id,
    'unit',
    left(u.name, 80),
    'unit-' || left(u.id::text, 8),
    coalesce(left(u.description, 300), 'Chapter / team channel'),
    u.id,
    false
  from public.org_units u
  where u.org_id = target_org_id
    and u.is_archived = false
    and not exists (
      select 1 from public.chat_channels c
      where c.org_id = target_org_id and c.unit_id = u.id and c.kind = 'unit'
    )
  on conflict (org_id, slug) do nothing;
end;
$$;

create or replace function public.get_or_create_dm_channel(
  target_org_id uuid,
  other_membership_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_my_membership_id uuid;
  v_other_user_id uuid;
  v_other_name text;
  v_pair_key text;
  v_channel_id uuid;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select id into v_my_membership_id
  from public.org_memberships
  where org_id = target_org_id and user_id = v_uid and status = 'active';

  if v_my_membership_id is null then
    raise exception 'Active organization membership required.';
  end if;

  select m.user_id, coalesce(nullif(trim(p.full_name), ''), p.email, 'Direct message')
  into v_other_user_id, v_other_name
  from public.org_memberships m
  left join public.profiles p on p.id = m.user_id
  where m.org_id = target_org_id
    and m.id = other_membership_id
    and m.status = 'active';

  if v_other_user_id is null then
    raise exception 'Target member not found in this organization.';
  end if;

  if v_other_user_id = v_uid then
    raise exception 'Cannot start a direct message with yourself.';
  end if;

  v_pair_key := least(v_uid::text, v_other_user_id::text) || ':' || greatest(v_uid::text, v_other_user_id::text);

  select id into v_channel_id
  from public.chat_channels
  where org_id = target_org_id and dm_pair_key = v_pair_key;

  if v_channel_id is not null then
    return v_channel_id;
  end if;

  insert into public.chat_channels (
    org_id, kind, name, description, dm_pair_key, is_read_only, created_by_user_id
  )
  values (
    target_org_id, 'dm', left(v_other_name, 80), 'Private direct message', v_pair_key, false, v_uid
  )
  on conflict (org_id, dm_pair_key) do update set updated_at = now()
  returning id into v_channel_id;

  insert into public.chat_channel_members (org_id, channel_id, user_id, membership_id, role)
  values
    (target_org_id, v_channel_id, v_uid, v_my_membership_id, 'member'),
    (target_org_id, v_channel_id, v_other_user_id, other_membership_id, 'member')
  on conflict (channel_id, user_id) do nothing;

  return v_channel_id;
end;
$$;

create or replace function public.create_group_chat_channel(
  target_org_id uuid,
  channel_name text,
  channel_description text,
  member_membership_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_my_membership_id uuid;
  v_channel_id uuid;
begin
  if v_uid is null or not public.has_org_permission(target_org_id, 'chat.create_group') then
    raise exception 'You do not have permission to create group chats.';
  end if;

  if char_length(trim(coalesce(channel_name, ''))) < 2 then
    raise exception 'Group name must be at least 2 characters.';
  end if;

  select id into v_my_membership_id
  from public.org_memberships
  where org_id = target_org_id and user_id = v_uid and status = 'active';

  if v_my_membership_id is null then
    raise exception 'Active organization membership required.';
  end if;

  insert into public.chat_channels (
    org_id, kind, name, description, is_read_only, created_by_user_id
  )
  values (
    target_org_id,
    'group',
    left(trim(channel_name), 80),
    left(coalesce(trim(channel_description), ''), 300),
    false,
    v_uid
  )
  returning id into v_channel_id;

  insert into public.chat_channel_members (org_id, channel_id, user_id, membership_id, role)
  values (target_org_id, v_channel_id, v_uid, v_my_membership_id, 'owner')
  on conflict (channel_id, user_id) do nothing;

  if member_membership_ids is not null and array_length(member_membership_ids, 1) > 0 then
    insert into public.chat_channel_members (org_id, channel_id, user_id, membership_id, role)
    select target_org_id, v_channel_id, m.user_id, m.id, 'member'
    from public.org_memberships m
    where m.org_id = target_org_id
      and m.status = 'active'
      and m.id = any(member_membership_ids)
      and m.user_id <> v_uid
    on conflict (channel_id, user_id) do nothing;
  end if;

  return v_channel_id;
end;
$$;

create or replace function public.get_or_create_project_chat_channel(
  target_org_id uuid,
  target_project_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_project_title text;
  v_channel_id uuid;
begin
  if v_uid is null or not public.is_org_member(target_org_id) then
    raise exception 'Unauthorized';
  end if;

  select title into v_project_title
  from public.projects
  where org_id = target_org_id and id = target_project_id;

  if v_project_title is null then
    raise exception 'Project not found in this organization.';
  end if;

  select id into v_channel_id
  from public.chat_channels
  where org_id = target_org_id and project_id = target_project_id and kind = 'project';

  if v_channel_id is not null then
    return v_channel_id;
  end if;

  insert into public.chat_channels (
    org_id, kind, name, slug, description, project_id, is_read_only, created_by_user_id
  )
  values (
    target_org_id,
    'project',
    left(v_project_title, 80),
    'proj-' || left(target_project_id::text, 8),
    'Project discussion channel',
    target_project_id,
    false,
    v_uid
  )
  on conflict (org_id, slug) do update set updated_at = now()
  returning id into v_channel_id;

  return v_channel_id;
end;
$$;

create or replace function public.get_org_chat_unread_counts(target_org_id uuid)
returns table (channel_id uuid, unread_count integer)
language sql
stable
security definer
set search_path = public
as $$
  with me as (
    select m.user_id, m.joined_at
    from public.org_memberships m
    where m.org_id = target_org_id
      and m.user_id = auth.uid()
      and m.status = 'active'
    limit 1
  )
  select
    c.id as channel_id,
    count(msg.id)::integer as unread_count
  from public.chat_channels c
  cross join me
  left join public.chat_channel_members cm
    on cm.channel_id = c.id and cm.user_id = me.user_id
  left join public.chat_messages msg
    on msg.channel_id = c.id
    and msg.deleted_at is null
    and msg.sender_user_id <> me.user_id
    and msg.created_at > coalesce(cm.last_read_at, me.joined_at)
  where c.org_id = target_org_id
    and c.is_archived = false
    and public.can_access_chat_channel(c.id)
    and coalesce(cm.muted, false) = false
  group by c.id;
$$;

create or replace function public.get_org_chat_total_unread(target_org_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(unread_count), 0)::integer
  from public.get_org_chat_unread_counts(target_org_id);
$$;

revoke execute on function public.ensure_org_chat_channels(uuid) from public, anon;
revoke execute on function public.get_or_create_dm_channel(uuid, uuid) from public, anon;
revoke execute on function public.create_group_chat_channel(uuid, text, text, uuid[]) from public, anon;
revoke execute on function public.get_or_create_project_chat_channel(uuid, uuid) from public, anon;
revoke execute on function public.get_org_chat_unread_counts(uuid) from public, anon;
revoke execute on function public.get_org_chat_total_unread(uuid) from public, anon;
revoke execute on function public.trg_chat_messages_after_insert() from public, anon, authenticated;
revoke execute on function public.trg_org_units_create_chat_channel() from public, anon, authenticated;
grant execute on function public.ensure_org_chat_channels(uuid) to authenticated;
grant execute on function public.get_or_create_dm_channel(uuid, uuid) to authenticated;
grant execute on function public.create_group_chat_channel(uuid, text, text, uuid[]) to authenticated;
grant execute on function public.get_or_create_project_chat_channel(uuid, uuid) to authenticated;
grant execute on function public.get_org_chat_unread_counts(uuid) to authenticated;
grant execute on function public.get_org_chat_total_unread(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Row-Level Security
-- -----------------------------------------------------------------------------
alter table public.chat_channels enable row level security;
alter table public.chat_channel_members enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_message_reactions enable row level security;
alter table public.chat_polls enable row level security;
alter table public.chat_poll_votes enable row level security;

-- Channels
drop policy if exists chat_channels_select on public.chat_channels;
create policy chat_channels_select on public.chat_channels
  for select using (public.can_access_chat_channel(id));

drop policy if exists chat_channels_update on public.chat_channels;
create policy chat_channels_update on public.chat_channels
  for update using (public.can_moderate_chat_channel(id))
  with check (public.can_moderate_chat_channel(id));

drop policy if exists chat_channels_delete on public.chat_channels;
create policy chat_channels_delete on public.chat_channels
  for delete using (
    kind in ('group', 'project')
    and public.can_moderate_chat_channel(id)
  );

-- Channel members
drop policy if exists chat_channel_members_select on public.chat_channel_members;
create policy chat_channel_members_select on public.chat_channel_members
  for select using (public.can_access_chat_channel(channel_id));

drop policy if exists chat_channel_members_insert_self_or_owner on public.chat_channel_members;
create policy chat_channel_members_insert_self_or_owner on public.chat_channel_members
  for insert with check (
    public.is_org_member(org_id)
    and (
      -- Active member can record their own membership/read pointer on non-private channels
      (
        user_id = (select auth.uid())
        and role = 'member'
        and exists (
          select 1 from public.chat_channels c
          where c.id = channel_id
            and c.org_id = chat_channel_members.org_id
            and c.kind in ('org_general', 'org_announcements', 'unit', 'project')
            and public.can_access_chat_channel(c.id)
        )
      )
      -- Group owner/moderator can invite active org members to a custom group
      or exists (
        select 1 from public.chat_channels c
        where c.id = channel_id
          and c.org_id = chat_channel_members.org_id
          and c.kind = 'group'
          and public.can_moderate_chat_channel(c.id)
      )
    )
  );

drop policy if exists chat_channel_members_update_self on public.chat_channel_members;
create policy chat_channel_members_update_self on public.chat_channel_members
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists chat_channel_members_delete on public.chat_channel_members;
create policy chat_channel_members_delete on public.chat_channel_members
  for delete using (
    (user_id = (select auth.uid()) and exists (
      select 1 from public.chat_channels c where c.id = channel_id and c.kind = 'group'
    ))
    or exists (
      select 1 from public.chat_channels c
      where c.id = channel_id and c.kind = 'group' and public.can_moderate_chat_channel(c.id)
    )
  );

-- Messages
drop policy if exists chat_messages_select on public.chat_messages;
create policy chat_messages_select on public.chat_messages
  for select using (public.can_access_chat_channel(channel_id));

drop policy if exists chat_messages_insert on public.chat_messages;
create policy chat_messages_insert on public.chat_messages
  for insert with check (
    sender_user_id = (select auth.uid())
    and public.can_post_chat_channel(channel_id)
  );

drop policy if exists chat_messages_update on public.chat_messages;
create policy chat_messages_update on public.chat_messages
  for update using (
    public.can_access_chat_channel(channel_id)
    and (
      sender_user_id = (select auth.uid())
      or public.can_moderate_chat_channel(channel_id)
    )
  )
  with check (
    public.can_access_chat_channel(channel_id)
    and (
      sender_user_id = (select auth.uid())
      or public.can_moderate_chat_channel(channel_id)
    )
  );

-- Reactions
drop policy if exists chat_reactions_select on public.chat_message_reactions;
create policy chat_reactions_select on public.chat_message_reactions
  for select using (public.can_access_chat_channel(channel_id));

drop policy if exists chat_reactions_insert on public.chat_message_reactions;
create policy chat_reactions_insert on public.chat_message_reactions
  for insert with check (
    user_id = (select auth.uid())
    and public.can_access_chat_channel(channel_id)
  );

drop policy if exists chat_reactions_delete on public.chat_message_reactions;
create policy chat_reactions_delete on public.chat_message_reactions
  for delete using (
    user_id = (select auth.uid())
    and public.can_access_chat_channel(channel_id)
  );

-- Polls
drop policy if exists chat_polls_select on public.chat_polls;
create policy chat_polls_select on public.chat_polls
  for select using (public.can_access_chat_channel(channel_id));

drop policy if exists chat_polls_insert on public.chat_polls;
create policy chat_polls_insert on public.chat_polls
  for insert with check (
    created_by_user_id = (select auth.uid())
    and public.can_post_chat_channel(channel_id)
  );

drop policy if exists chat_polls_update on public.chat_polls;
create policy chat_polls_update on public.chat_polls
  for update using (
    created_by_user_id = (select auth.uid())
    or public.can_moderate_chat_channel(channel_id)
  )
  with check (
    created_by_user_id = (select auth.uid())
    or public.can_moderate_chat_channel(channel_id)
  );

-- Poll votes
drop policy if exists chat_poll_votes_select on public.chat_poll_votes;
create policy chat_poll_votes_select on public.chat_poll_votes
  for select using (public.can_access_chat_channel(channel_id));

drop policy if exists chat_poll_votes_insert on public.chat_poll_votes;
create policy chat_poll_votes_insert on public.chat_poll_votes
  for insert with check (
    user_id = (select auth.uid())
    and public.can_access_chat_channel(channel_id)
    and exists (
      select 1 from public.chat_polls p
      where p.id = poll_id and p.closed_at is null
    )
  );

drop policy if exists chat_poll_votes_delete on public.chat_poll_votes;
create policy chat_poll_votes_delete on public.chat_poll_votes
  for delete using (
    user_id = (select auth.uid())
    and public.can_access_chat_channel(channel_id)
    and exists (
      select 1 from public.chat_polls p
      where p.id = poll_id and p.closed_at is null
    )
  );

-- -----------------------------------------------------------------------------
-- 7. Private Storage bucket for chat attachments (no SVG/HTML/JS!)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'oms-chat-files',
  'oms-chat-files',
  false,
  5242880,
  array[
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif',
    'application/pdf',
    'text/plain',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array[
        'image/png',
        'image/jpeg',
        'image/webp',
        'image/gif',
        'application/pdf',
        'text/plain',
        'text/csv',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      ];

drop policy if exists oms_chat_files_select on storage.objects;
create policy oms_chat_files_select on storage.objects
  for select using (
    bucket_id = 'oms-chat-files'
    and split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and split_part(name, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.can_access_chat_channel(split_part(name, '/', 2)::uuid)
    and exists (
      select 1 from public.chat_channels c
      where c.id = split_part(name, '/', 2)::uuid
        and c.org_id = split_part(name, '/', 1)::uuid
    )
  );

drop policy if exists oms_chat_files_insert on storage.objects;
create policy oms_chat_files_insert on storage.objects
  for insert with check (
    bucket_id = 'oms-chat-files'
    and split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and split_part(name, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.can_post_chat_channel(split_part(name, '/', 2)::uuid)
    and exists (
      select 1 from public.chat_channels c
      where c.id = split_part(name, '/', 2)::uuid
        and c.org_id = split_part(name, '/', 1)::uuid
    )
  );

drop policy if exists oms_chat_files_delete on storage.objects;
create policy oms_chat_files_delete on storage.objects
  for delete using (
    bucket_id = 'oms-chat-files'
    and split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and split_part(name, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and exists (
      select 1 from public.chat_channels c
      where c.id = split_part(name, '/', 2)::uuid
        and c.org_id = split_part(name, '/', 1)::uuid
    )
    and (
      owner = (select auth.uid())
      or public.can_moderate_chat_channel(split_part(name, '/', 2)::uuid)
    )
  );

-- -----------------------------------------------------------------------------
-- 8. Realtime publication + replica identity for exact delete events
-- -----------------------------------------------------------------------------
alter table public.chat_message_reactions replica identity full;
alter table public.chat_poll_votes replica identity full;

do $$
declare
  t text;
begin
  foreach t in array array[
    'chat_channels',
    'chat_messages',
    'chat_message_reactions',
    'chat_polls',
    'chat_poll_votes'
  ] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
