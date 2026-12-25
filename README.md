# Organization Management System

A configurable, multi-tenant **Organization Management System** for managing people, work distribution, institutional knowledge, verified contributions, events, and leadership continuity in one secure workspace.

> **Initial Pilot:** MMIT IEEE Student Branch (separate operational workspace complementing the existing public-facing website via a controlled, read-only publishing API—never direct database access).
>
> **Status:** All 13 core modules built (**35 Next.js routes**, **9 live Supabase PostgreSQL 17 migrations**, **25 passing unit tests**, Playwright smoke suite, and live HTTP checks).

## Modules Included

1. **Multi-Tenant Workspaces & Onboarding:** Template packs (*Student Branch / Club*, *NGO / Community Group*, *Research Group / Lab*, *Startup / Small Team*), workspace switcher, editable live terminology.
2. **People, Invites & Structure:** Recursive units (committees/chapters/teams), member directory, self-set availability status, SHA-256 hashed single-use invite links (`/invite/[token]`).
3. **Configurable RBAC & Audit:** Custom roles, interactive 25-permission matrix editor, append-only `audit_logs`.
4. **Work Distribution & Task Lifecycle:** Projects, tasks (**List / Kanban / Calendar**), **3 independent dimensions** (`Status`, `Priority`, `Deadline Health`), reason/evidence transition gates, assignees, dependencies, subtasks, comments, history, private Storage attachments (5-min signed URLs), `my-work`, and SOP Runbook Task Spawner (`T-7` / `T+2`).
5. **Organization Memory:** Documents, meeting minutes, `#tags`, visibility scopes (`public_publishable`, `org_members`, `unit_members`, `restricted_roles`), ADR-style decision supersede chains, permission-aware FTS, and deterministic AI-free action-item approval.
6. **Member Contribution Passport:** Claim submission (category evidence enforcement), org/unit verifier queue, formula-safe CSV export, printable PDF view, opt-in public proof link (`/verify/[token]`), and user-owned cross-org transcript (`/transcript`).
7. **Events & Activities (Phase 3):** Planning, registrations, attendance check-in, feedback & average ratings, printable certificates, one-click stage-to-public-API.
8. **Announcements & Notifications:** Pinned/unit-scoped announcements and in-app notification inbox (with automatic task-assignment alerts).
9. **Non-Punitive Reports & Intelligence:** Status distribution bars, unit load balance, verified hours — zero individual rankings.
10. **Leadership Handover & Continuity:** Checklists, credential-pointer safety warning (no passwords stored), dual sign-off (`outgoing` + `incoming`/`reviewer`).
11. **Controlled Public Publishing API:** Staging queue, SHA-256 hashed `oms_pub_*` tokens, rate-limited `GET /api/public/v1/[orgSlug]/announcement|event|achievement`.
12. **Optional Citation-Grounded AI Assistant (Phase 4):** Pluggable `AiProvider` (`none` default `ExtractiveRetrievalProvider` + optional `gemini` REST adapter), strictly RLS-filtered and read-only.
13. **Portability:** Admin-only Org Snapshot JSON export (`/api/orgs/[orgSlug]/export`).

## Tech Stack

- **App:** Next.js 15 (App Router), TypeScript (strict), Tailwind CSS v4, Zod, Lucide React
- **Database / Auth / Storage:** Supabase (PostgreSQL 17 + RLS + composite FKs, Auth, private Storage)
- **Testing & CI:** Vitest, Playwright, ESLint, GitHub Actions

## Quick Start

```bash
npm install
cp .env.example .env.local
# Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev
```

### Verification Commands

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm run test:e2e
```

## Documentation

- [Architecture & Multi-Tenancy Contract](docs/architecture.md)
- [Database Schema Overview](docs/schema.md)
- [RBAC & Permission Matrix](docs/rbac-matrix.md)
- [Deployment Guide](docs/deployment.md)
- [Security & Trust Posture](docs/security.md)
- [Pilot Validation Checklist](docs/pilot-checklist.md)
- [MMIT IEEE Discovery Worksheet](docs/mmit-ieee-discovery.md)
- [Contributing Guidelines](CONTRIBUTING.md)

## License

All Rights Reserved © 2026 Bhagyesh More. A final open-source or source-available license (e.g. AGPL-3.0 vs Apache-2.0 vs PolyForm Noncommercial) will be selected after pilot validation.
