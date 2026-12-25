# Contributing to Organization Management System

Thank you for your interest in the **Organization Management System**.

## Development Principles

1. **Zero hardcoding for any single organization:** Keep unit names, role titles, statuses, labels, and contribution categories configurable in data/templates.
2. **Strict tenant isolation:** Every organization-owned record must include `org_id`, use composite foreign keys `(org_id, id)`, and pass PostgreSQL Row-Level Security (RLS) policies plus server-side permission checks.
3. **Keep task dimensions separate:** Never collapse `status`, `priority`, and `deadline_health` into a single enum or badge.
4. **Non-punitive intelligence:** Do not introduce individual member leaderboards or simplistic performance rankings.
5. **AI is optional:** Core workflows must remain complete when AI is disabled. AI features may only suggest/draft with source citations and explicit human confirmation.
6. **No secrets in git or handovers:** Never commit `.env*`, API tokens, credentials, datasets, or exports.

## Local Workflow

```bash
npm install
npm run lint
npm run typecheck
npm run test
npm run build
```

## Pull Request Checklist

- [ ] Changes respect modular monolith boundaries (`src/modules/*`).
- [ ] All new database tables have `org_id`, composite FKs, and RLS policies.
- [ ] Unit tests cover new domain logic, state transitions, and edge cases.
- [ ] `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` pass.
- [ ] No secrets, `.env` files, or unrelated artifacts are included in the diff.
