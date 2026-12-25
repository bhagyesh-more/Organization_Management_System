# Deployment Guide

## 1. Prerequisites
- GitHub repository: `https://github.com/bhagyesh-more/Organization_Management_System`
- Supabase project (PostgreSQL 15+ with migrations `0001`–`0009` applied)
- Vercel (or any Node.js 22 hosting platform)

## 2. Environment Variables
Set these in your hosting provider (never commit `.env.local`):

| Variable | Required | Scope | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Yes | Public | Deployed HTTPS URL (e.g., `https://oms.yourdomain.org`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public | Modern `sb_publishable_...` key |
| `AI_PROVIDER` | No | Server | `none` (default) or `gemini` |
| `AI_API_KEY` | Only if `AI_PROVIDER=gemini` | Server | Never prefix with `NEXT_PUBLIC_` |

## 3. Supabase Auth Configuration
In **Supabase Dashboard → Authentication → URL Configuration**:
1. Set **Site URL** to your deployed `NEXT_PUBLIC_APP_URL`.
2. Add Redirect URLs:
   - `https://<your-domain>/auth/callback`
   - `http://localhost:3000/auth/callback` (local dev)
3. Configure custom SMTP (e.g., Resend / Postmark) before onboarding real committees so signup & password-reset emails deliver reliably.

## 4. Database Migrations & Backups
- Apply migrations in strict numeric order (`0001` → `0009`) via Supabase CLI (`supabase db push`) or MCP.
- Enable scheduled backups in Supabase; organizations can also self-export anytime via **Settings → Export org snapshot (JSON)**.

## 5. Scaling Rate Limits
`src/lib/rate-limit.ts` uses an in-memory fixed window suitable for single-instance/pilot traffic. For multi-region serverless scale, swap its backing store for **Upstash Redis** or **Vercel KV** keeping the exact same `checkRateLimit` signature.

## 6. Public Website Integration (e.g., MMIT IEEE)
1. In the OMS workspace, open **Publishing**.
2. Create a scoped read-only token (`oms_pub_...`) and store it server-side in the public website's environment.
3. Have the public website fetch:
   `GET https://<oms-domain>/api/public/v1/<orgSlug>/announcement|event|achievement`
   with header `Authorization: Bearer <token>`.
4. Never share database connection strings with external websites.
