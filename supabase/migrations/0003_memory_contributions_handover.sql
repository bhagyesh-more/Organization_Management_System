-- =============================================================================
-- 0003_memory_contributions_handover.sql
-- Organization Memory, ADR-style Decisions, Member Contribution Passport,
-- Leadership Handovers (zero credentials!), and Controlled Public Publishing
-- =============================================================================

create type public.content_visibility as enum (
  'public_publishable',
  'org_members',
  'unit_members',
  'restricted_roles'
);

create type public.verification_status as enum ('draft', 'pending', 'verified', 'rejected');
create type public.publish_state as enum ('draft', 'approved', 'published', 'unpublished');

-- -----------------------------------------------------------------------------
-- Organization Memory: Documents & full-text search
-- -----------------------------------------------------------------------------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  unit_id uuid,
  project_id uuid,
  doc_type text not null default 'note' check (doc_type in ('minutes', 'policy', 'report', 'runbook', 'event_doc', 'handover_note', 'note')),
  title text not null check (char_length(trim(title)) between 2 and 180),
  body_markdown text not null default '',
  visibility public.content_visibility not null default 'org_members',
  author_membership_id uuid,
  search_vector tsvector generated always as (
    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(body_markdown, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, unit_id) references public.org_units(org_id, id) on delete set null,
  foreign key (org_id, project_id) references public.projects(org_id, id) on delete set null,
  foreign key (org_id, author_membership_id) references public.org_memberships(org_id, id) on delete set null
);

create index idx_documents_fts on public.documents using gin(search_vector);
create index idx_documents_org_visibility on public.documents(org_id, visibility);

create trigger trg_documents_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

create table public.document_tags (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  unique (org_id, id),
  unique (org_id, name)
);

create table public.document_tag_links (
  org_id uuid not null references public.organizations(id) on delete cascade,
  document_id uuid not null,
  tag_id uuid not null,
  primary key (document_id, tag_id),
  foreign key (org_id, document_id) references public.documents(org_id, id) on delete cascade,
  foreign key (org_id, tag_id) references public.document_tags(org_id, id) on delete cascade
);

-- -----------------------------------------------------------------------------
-- ADR-style Decision Log (with supersede chain)
-- -----------------------------------------------------------------------------
create table public.decisions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  unit_id uuid,
  source_document_id uuid,
  title text not null check (char_length(trim(title)) between 2 and 180),
  context text not null,
  decision_text text not null,
  status text not null default 'proposed' check (status in ('proposed', 'approved', 'superseded', 'rejected')),
  supersedes_decision_id uuid,
  visibility public.content_visibility not null default 'org_members',
  approved_by_user_id uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, unit_id) references public.org_units(org_id, id) on delete set null,
  foreign key (org_id, source_document_id) references public.documents(org_id, id) on delete set null,
  foreign key (org_id, supersedes_decision_id) references public.decisions(org_id, id) on delete set null
);

-- -----------------------------------------------------------------------------
-- Member Contribution Passport & verification workflow
-- -----------------------------------------------------------------------------
create table public.contribution_categories (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  key text not null check (key ~ '^[a-z][a-z0-9_]{1,48}$'),
  name text not null check (char_length(trim(name)) between 2 and 80),
  requires_evidence boolean not null default true,
  sort_order integer not null default 0,
  unique (org_id, id),
  unique (org_id, key)
);

create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  membership_id uuid not null,
  category_id uuid not null,
  unit_id uuid,
  project_id uuid,
  title text not null check (char_length(trim(title)) between 2 and 160),
  summary text not null default '',
  hours_contributed numeric(6, 2) check (hours_contributed is null or hours_contributed >= 0),
  occurred_on date not null default current_date,
  evidence_url text,
  verification_status public.verification_status not null default 'pending',
  verified_by_user_id uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  reviewer_note text,
  -- Opt-in token for public read-only proof page (/verify/[token])
  public_verify_token text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, membership_id) references public.org_memberships(org_id, id) on delete cascade,
  foreign key (org_id, category_id) references public.contribution_categories(org_id, id) on delete restrict,
  foreign key (org_id, unit_id) references public.org_units(org_id, id) on delete set null,
  foreign key (org_id, project_id) references public.projects(org_id, id) on delete set null
);

create index idx_contributions_member on public.contributions(org_id, membership_id, verification_status);

create trigger trg_contributions_updated_at
  before update on public.contributions
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Leadership Handovers (NO passwords, tokens, or secrets stored here!)
-- -----------------------------------------------------------------------------
create table public.handovers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  unit_id uuid,
  role_title text not null,
  term_label text not null,
  outgoing_membership_id uuid,
  incoming_membership_id uuid,
  lessons_learned text not null default '',
  credential_pointer_guidance text not null default '',
  state text not null default 'draft' check (state in ('draft', 'in_review', 'signed_off')),
  signed_off_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, unit_id) references public.org_units(org_id, id) on delete set null,
  foreign key (org_id, outgoing_membership_id) references public.org_memberships(org_id, id) on delete set null,
  foreign key (org_id, incoming_membership_id) references public.org_memberships(org_id, id) on delete set null
);

create table public.handover_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  handover_id uuid not null,
  item_type text not null check (item_type in ('task', 'document', 'contact', 'recurring_duty', 'risk', 'checklist')),
  title text not null,
  notes text,
  linked_entity_id uuid,
  is_completed boolean not null default false,
  sort_order integer not null default 0,
  foreign key (org_id, handover_id) references public.handovers(org_id, id) on delete cascade
);

create table public.handover_signoffs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  handover_id uuid not null,
  signer_membership_id uuid not null,
  signer_role text not null check (signer_role in ('outgoing', 'incoming', 'reviewer')),
  note text,
  signed_at timestamptz not null default now(),
  unique (handover_id, signer_membership_id, signer_role),
  foreign key (org_id, handover_id) references public.handovers(org_id, id) on delete cascade,
  foreign key (org_id, signer_membership_id) references public.org_memberships(org_id, id) on delete cascade
);

-- -----------------------------------------------------------------------------
-- Controlled Public Website Publishing Boundary (never direct DB coupling)
-- -----------------------------------------------------------------------------
create table public.org_publish_queue (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  resource_type text not null check (resource_type in ('announcement', 'event', 'achievement')),
  slug text not null,
  title text not null,
  public_payload jsonb not null default '{}'::jsonb,
  state public.publish_state not null default 'draft',
  approved_by_user_id uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, id),
  unique (org_id, resource_type, slug)
);

create table public.org_api_tokens (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  token_prefix text not null,
  token_hash text not null unique,
  scopes text[] not null default array['public:read'],
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Row-Level Security (visibility-aware!)
-- -----------------------------------------------------------------------------
alter table public.documents enable row level security;
alter table public.document_tags enable row level security;
alter table public.document_tag_links enable row level security;
alter table public.decisions enable row level security;
alter table public.contribution_categories enable row level security;
alter table public.contributions enable row level security;
alter table public.handovers enable row level security;
alter table public.handover_items enable row level security;
alter table public.handover_signoffs enable row level security;
alter table public.org_publish_queue enable row level security;
alter table public.org_api_tokens enable row level security;

create policy documents_select_authorized on public.documents
  for select using (
    public.is_org_member(org_id)
    and (
      visibility in ('public_publishable', 'org_members')
      or (visibility = 'unit_members' and unit_id is not null and (
        public.is_unit_member(org_id, unit_id)
        or public.has_org_permission(org_id, 'doc.read_restricted')
      ))
      or (visibility = 'restricted_roles' and public.has_org_permission(org_id, 'doc.read_restricted'))
    )
  );

create policy documents_write on public.documents
  for insert with check (public.has_org_permission(org_id, 'doc.write', unit_id));

create policy documents_update on public.documents
  for update using (public.has_org_permission(org_id, 'doc.write', unit_id));

create policy doc_tags_select on public.document_tags
  for select using (public.is_org_member(org_id));
create policy doc_tags_write on public.document_tags
  for all using (public.has_org_permission(org_id, 'doc.write'))
  with check (public.has_org_permission(org_id, 'doc.write'));

create policy doc_tag_links_select on public.document_tag_links
  for select using (
    exists (
      select 1 from public.documents d
      where d.org_id = document_tag_links.org_id
        and d.id = document_tag_links.document_id
    )
  );
create policy doc_tag_links_write on public.document_tag_links
  for all using (public.has_org_permission(org_id, 'doc.write'))
  with check (public.has_org_permission(org_id, 'doc.write'));

create policy decisions_select_authorized on public.decisions
  for select using (
    public.is_org_member(org_id)
    and (
      visibility in ('public_publishable', 'org_members')
      or (visibility = 'unit_members' and unit_id is not null and (
        public.is_unit_member(org_id, unit_id)
        or public.has_org_permission(org_id, 'doc.read_restricted')
      ))
      or (visibility = 'restricted_roles' and public.has_org_permission(org_id, 'doc.read_restricted'))
    )
  );

create policy decisions_manage on public.decisions
  for all using (public.has_org_permission(org_id, 'decision.approve', unit_id))
  with check (public.has_org_permission(org_id, 'decision.approve', unit_id));

create policy contrib_categories_select on public.contribution_categories
  for select using (public.is_org_member(org_id));
create policy contrib_categories_manage on public.contribution_categories
  for all using (public.has_org_permission(org_id, 'org.manage'))
  with check (public.has_org_permission(org_id, 'org.manage'));

create policy contributions_select on public.contributions
  for select using (
    exists (
      select 1 from public.org_memberships m
      where m.org_id = contributions.org_id
        and m.id = contributions.membership_id
        and m.user_id = auth.uid()
    )
    or public.has_org_permission(org_id, 'contribution.verify', unit_id)
  );

create policy contributions_insert_own on public.contributions
  for insert with check (
    exists (
      select 1 from public.org_memberships m
      where m.org_id = contributions.org_id
        and m.id = contributions.membership_id
        and m.user_id = auth.uid()
        and m.status = 'active'
    )
  );

create policy contributions_update_verifier on public.contributions
  for update using (public.has_org_permission(org_id, 'contribution.verify', unit_id));

create policy handovers_select on public.handovers
  for select using (
    public.has_org_permission(org_id, 'handover.manage', unit_id)
    or exists (
      select 1 from public.org_memberships m
      where m.org_id = handovers.org_id
        and m.user_id = auth.uid()
        and m.id in (handovers.outgoing_membership_id, handovers.incoming_membership_id)
    )
  );

create policy handovers_manage on public.handovers
  for all using (public.has_org_permission(org_id, 'handover.manage', unit_id))
  with check (public.has_org_permission(org_id, 'handover.manage', unit_id));

create policy handover_items_select on public.handover_items
  for select using (
    exists (
      select 1 from public.handovers h
      where h.org_id = handover_items.org_id
        and h.id = handover_items.handover_id
    )
  );
create policy handover_items_manage on public.handover_items
  for all using (public.has_org_permission(org_id, 'handover.manage'))
  with check (public.has_org_permission(org_id, 'handover.manage'));

create policy handover_signoffs_select on public.handover_signoffs
  for select using (public.is_org_member(org_id));
create policy handover_signoffs_insert on public.handover_signoffs
  for insert with check (public.has_org_permission(org_id, 'handover.signoff'));

create policy publish_queue_select on public.org_publish_queue
  for select using (public.is_org_member(org_id));
create policy publish_queue_manage on public.org_publish_queue
  for all using (public.has_org_permission(org_id, 'publish.approve'))
  with check (public.has_org_permission(org_id, 'publish.approve'));

create policy api_tokens_manage on public.org_api_tokens
  for all using (public.has_org_permission(org_id, 'org.manage'))
  with check (public.has_org_permission(org_id, 'org.manage'));

-- -----------------------------------------------------------------------------
-- Permission-aware full-text search RPC (inherits caller's RLS automatically)
-- -----------------------------------------------------------------------------
create or replace function public.search_authorized_documents(
  target_org_id uuid,
  search_query text,
  max_results integer default 20
)
returns table (
  id uuid,
  title text,
  doc_type text,
  visibility public.content_visibility,
  unit_id uuid,
  rank real,
  updated_at timestamptz
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    d.id,
    d.title,
    d.doc_type,
    d.visibility,
    d.unit_id,
    ts_rank(d.search_vector, plainto_tsquery('english', search_query)) as rank,
    d.updated_at
  from public.documents d
  where d.org_id = target_org_id
    and d.search_vector @@ plainto_tsquery('english', search_query)
  order by rank desc, d.updated_at desc
  limit least(greatest(max_results, 1), 50);
$$;
