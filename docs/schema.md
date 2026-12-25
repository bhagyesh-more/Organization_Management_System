# Database Schema Overview

All migrations live under `supabase/migrations/` and target PostgreSQL 15+ (Supabase compatible).

## Migration Files

1. `0001_core_multi_tenancy.sql`
   - `organizations` — tenant root, slug, branding, terminology JSONB, settings JSONB
   - `profiles` — user profile synced with `auth.users`
   - `org_memberships` — multi-org membership (`active`, `invited`, `alumni`, `suspended`), availability status (`available`, `balanced`, `stretched`, `unavailable`)
   - `org_invitations` — hashed invite tokens with expiry and target roles/units
   - `org_units` — recursive hierarchy (committees, chapters, teams, departments)
   - `roles`, `role_permissions`, `member_role_assignments` — configurable RBAC (global or unit-scoped)
   - `audit_logs` — append-only security and governance history
   - Helper functions: `is_org_member(uuid)`, `has_org_permission(uuid, text, uuid)`

2. `0002_work_management.sql`
   - `workflow_statuses` — configurable statuses mapped to canonical lifecycle enum + `requires_evidence` & `requires_reason` flags
   - `projects` & `project_milestones`
   - `tasks` — stores `status_id`, `priority`, `due_at`, `completed_at` separately (never mixing deadline health into status)
   - `task_assignees`, `task_subtasks`, `task_dependencies`, `task_comments`, `task_status_history`, `task_attachments`, `task_templates`

3. `0003_memory_contributions_handover.sql`
   - `documents` — `visibility` (`public_publishable`, `org_members`, `unit_members`, `restricted_roles`), `search_vector` (`tsvector` + GIN index)
   - `document_tags` & `document_tag_links`
   - `decisions` — ADR-style decision records with `supersedes_decision_id`
   - `contribution_categories` & `contributions` — verification workflow + optional `public_verify_token`
   - `handovers`, `handover_items`, `handover_signoffs` — checklist + dual sign-off (explicitly no credential columns)
   - `org_publish_queue` & `org_api_tokens` — controlled external website publishing boundary

4. `0004_auth_bootstrap_and_org_seed.sql` — `handle_new_user()` profile trigger, atomic `bootstrap_organization()`, `get_my_organizations()`, and private `oms-attachments` storage bucket RLS.
5. `0005_revoke_anon_definer_exec.sql` — revokes `PUBLIC`/`anon` execute on internal `SECURITY DEFINER` functions.
6. `0006_public_verify_rpc.sql` — sanitized `verify_contribution_token(p_token)` proof RPC.
7. `0007_invitations_rpc.sql` — safe single-use `accept_org_invitation(p_token_hash)` RPC.
8. `0008_public_api_rpc.sql` — `verify_public_api_token` and `get_published_public_items` RPCs.
9. `0009_events_announcements_notifications.sql` — `events`, `event_registrations`, `event_feedback`, `event_certificates`, `announcements`, and `notifications` with composite FKs and RLS.

## Key Schema Conventions

- **Composite Tenant Integrity:** Every tenant table declares `UNIQUE (org_id, id)` and uses `FOREIGN KEY (org_id, <col>) REFERENCES <parent>(org_id, id)`.
- **Timestamps:** `timestamptz not null default now()` for `created_at` and `updated_at`.
- **Safe Defaults:** `visibility` defaults to `org_members`; storage paths always start with `<org_id>/`; public publishing requires explicit `approved` → `published` state.
- **No Plaintext Secrets:** `org_api_tokens` stores only `token_hash` + `token_prefix`. Handover tables intentionally omit any secret/password field.
