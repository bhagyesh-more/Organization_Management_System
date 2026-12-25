# Pilot Validation Checklist (Brief Section 13)

Use this checklist during the **MMIT IEEE Student Branch** pilot and the **2nd unrelated organization** validation test.

## Configurability (Zero Code Changes)
- [ ] Can a new organization create its workspace from a template pack without developer intervention?
- [ ] Do custom terminology labels (`Committees` vs `Chapters` vs `Working Groups`), roles, task statuses, and contribution categories update across navigation and forms?
- [ ] Can a second, unrelated organization (NGO / research lab / startup) operate without code changes?

## Core Workflows
- [ ] Can a user belong to two organizations with separate roles and switch cleanly via the workspace switcher?
- [ ] Can a leader invite a 2nd user via single-use `/invite/[token]` link?
- [ ] Can a task simultaneously display `In Progress`, `High` priority, and `Overdue` independently across List, Kanban, and Calendar views?
- [ ] Do `requires_reason` and `requires_evidence` status gates block incomplete transitions and record history?
- [ ] Does task assignment populate the assignee's `My Work` and create an in-app notification?
- [ ] Do private Storage attachments upload cleanly and download only via 5-minute signed URLs?

## Knowledge, Contributions & Continuity
- [ ] Are `restricted_roles` documents invisible to regular members in directory listings, direct URLs, FTS search, AND `/assistant`?
- [ ] Do meeting-minutes `ACTION:` lines surface as reviewable drafts requiring human approval?
- [ ] Can a member submit a contribution, have an authorized org/unit verifier approve it, export CSV + printable PDF, and share `/verify/[token]`?
- [ ] Does Leadership Handover require **dual sign-off** (`outgoing` + `incoming`/`reviewer`) before closing?
- [ ] Does **Settings → Export org snapshot (JSON)** return a complete workspace archive and log `org.exported`?

## Events & Controlled Public Website API
- [ ] Can an event track registrations, check-ins, feedback ratings, and printable certificate codes?
- [ ] Does `Stage to Public API` start as `draft` and remain hidden until explicitly published?
- [ ] Does `GET /api/public/v1/[orgSlug]/event` return `401` without a Bearer token, `400` for internal resource types, and `200` with published items for a valid token?
