# Security & Trust Posture

## Multi-Tenant Isolation
- Every org-owned table stores `org_id uuid not null` with `UNIQUE (org_id, id)` and composite foreign keys `(org_id, ref_id)` — cross-tenant links fail at the PostgreSQL constraint layer.
- Row-Level Security (RLS) is enabled on **all** application tables and denies access by default.
- Live PostgreSQL 17 isolation testing confirmed:
  - Cross-tenant composite FK inserts raise `foreign_key_violation`.
  - Authenticated User B sees **0 rows** from Org A across `organizations`, `tasks`, `documents`, and `search_authorized_documents`.

## Secret & Token Hygiene
- Invitation tokens (`org_invitations.token_hash`) and public API tokens (`org_api_tokens.token_hash`) are stored **strictly as SHA-256 hashes**; plaintext values are displayed once at creation.
- Private storage bucket `oms-attachments` enforces `<org_id>/...` object path prefixes via RLS and serves downloads through **5-minute signed URLs**.
- Leadership handover records intentionally have **zero credential/password columns** and warn users against pasting secrets.
- CSV contribution exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Public & RPC Boundaries
- `SECURITY DEFINER` execute privileges are revoked from `PUBLIC`/`anon` except for 3 strictly token-gated read-only RPCs:
  1. `verify_contribution_token(p_token)` — min length 24, `verified` entries only, sanitized fields only.
  2. `verify_public_api_token(p_org_slug, p_token_hash)` — checks active org + non-revoked hashed token + `public:read` scope.
  3. `get_published_public_items(p_org_slug, p_resource_type, p_token_hash)` — returns `published` items only for allowed types (`announcement`, `event`, `achievement`).
- `/api/public/v1/*` enforces Bearer auth + sliding-window rate limiting + `Cache-Control: no-store`.

## AI Safety
- Default `AI_PROVIDER=none` uses `ExtractiveRetrievalProvider` (zero external LLM calls).
- Optional `GeminiCitationProvider` receives **only** RLS-filtered source titles, never writes to the database, and falls back gracefully on any error.

## Dependency Audit Note
Run `npm audit --omit=dev` periodically. As of initial build, 3 transitive advisories (`next` → `postcss`, and `zod <4.6.6`) have major-version fixes (`next@16`, `zod@4`). Schedule a dedicated upgrade branch + E2E test pass before wide public launch.
