# Architecture & Multi-Tenancy Contract

## 1. Architectural Style

The **Organization Management System** is designed as a **modular monolith** running on Next.js (App Router), TypeScript, and Supabase (PostgreSQL + Auth + Storage). Services are split into explicit domain modules under `src/modules/` so boundaries stay clean without premature microservice overhead.

```text
Browser / Client UI
        │
        ▼
Next.js App Router (Server Components, Server Actions, Route Handlers)
        │
        ├── Domain Modules (src/modules/*)
        │   ├── templates     # Org onboarding presets (Student Branch, NGO, Lab, Startup)
        │   ├── organizations # Workspaces, branding, terminology, settings
        │   ├── units         # Configurable hierarchy (committees, teams, chapters)
        │   ├── members       # Profiles, lifecycle, invitations, availability
        │   ├── rbac          # Roles, granular permission keys, policy resolver
        │   ├── workflows     # Configurable statuses mapped to internal lifecycle states
        │   ├── projects      # Initiatives, milestones, deliverables, risks
        │   ├── tasks         # 3-dimension task model, subtasks, dependencies, history
        │   ├── memory        # Documents, minutes, ADR-style decisions, permission-aware FTS
        │   ├── contributions # Contribution Passport, verification queue, proof tokens
        │   ├── handover      # Transition records, checklists, dual sign-off
        │   ├── intelligence  # Non-punitive workload, overdue & status summaries
        │   ├── audit         # Append-only audit logging
        │   ├── export        # Full org snapshot portability
        │   └── publishing    # Controlled read-only API queue for external websites
        │
        ▼
Supabase (PostgreSQL + RLS, Auth, Private Storage)
```

## 2. Non-Negotiable Invariants

### Tenant Isolation (Defense in Depth)
1. Every organization-owned table stores `org_id uuid not null`.
2. Every organization-owned table exposes `unique (org_id, id)` so child tables enforce **composite foreign keys** `(org_id, ref_id)`. Cross-tenant links are rejected by PostgreSQL itself.
3. PostgreSQL **Row-Level Security (RLS)** is enabled on every tenant table and denies access by default.
4. Server Actions and API route handlers also verify membership and granular permissions via `rbac` before executing mutations or returning data.
5. Storage objects live in private buckets under `<org_id>/<category>/<filename>` and are served only via short-lived signed URLs after an authorization check.

### Task Lifecycle Separation
Workflow `status`, `priority`, and `deadline_health` are independent dimensions:
- **Status** (`workflow_statuses`): Org-defined labels mapped to a canonical internal lifecycle (`backlog`, `assigned`, `accepted`, `in_progress`, `blocked`, `under_review`, `revision_required`, `completed`, `cancelled`).
- **Priority**: `critical`, `high`, `medium`, `low`.
- **Deadline Health** (computed dynamically from `due_at`, `completed_at`, lifecycle state, and reference clock): `none`, `upcoming`, `due_today`, `overdue`, `on_time`, `delayed`.

### Controlled Public Website Integration
- External websites (such as the MMIT IEEE public website) **never** connect directly to the PostgreSQL database.
- Approved items enter `org_publish_queue` (`draft` → `approved` → `published`).
- Public endpoints (`/api/public/v1/[orgSlug]/*`) authenticate using hashed, scoped read-only API tokens and return strictly sanitized public fields—never member contacts, internal tasks, or restricted documents.

### Human Accountability & Optional AI
- Core workflows must operate identically with `AI_PROVIDER=none`.
- Future AI retrieval enforces the exact same RLS/visibility filters as standard document search, attaches source citations, and produces drafts requiring human approval before any state change.

### Non-Punitive Intelligence & Secret-Free Handovers
- Reports summarize work status, blocked items, overdue counts, and team capacity without assigning punitive member rankings.
- Leadership handovers contain tasks, decisions, key contacts, and credential-handling *pointers* (never plaintext passwords, tokens, or API keys).
