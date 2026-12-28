# PingDesk

**Multi-Tenant Real-Time Customer Support Platform & Sub-3KB Modular Embeddable Chat Widget**

PingDesk is a production-architected SaaS application built with **Next.js 16 (App Router)**, **React 19**, **TypeScript (Strict Mode)**, **Tailwind CSS v4**, **Supabase (PostgreSQL + RLS + Auth + Realtime + Storage)**, and **Resend**.

---

## Key Capabilities

- **Dual-Level Multi-Tenancy (`Workspaces -> Sites`)**: Every organization owns isolated workspaces and multiple websites enforced via composite foreign keys and PostgreSQL Row Level Security (RLS) across tables, `realtime.messages`, and private `storage.objects`.
- **Two-Step Email + Mandatory 6-Digit OTP Authentication**:
  - Zero full session while in `OTP_PENDING` state (pre-auth `HttpOnly` challenge cookie only).
  - Length-prefixed `HMAC-SHA256` challenge binding (`challengeId` + `email` + `code`), 5-minute TTL, 5-attempt cap, single-use atomic consumption via PostgreSQL RPC (`consume_otp_challenge_atomic`), and Resend delivery.
  - Official `@supabase/ssr` cookie session lifecycle (zero tokens in `localStorage`) + optional native Supabase TOTP MFA (`AAL1 -> AAL2`).
- **Centralized 5-Role RBAC**: `OWNER`, `ADMIN`, `SUPERVISOR`, `AGENT`, and `VIEWER` enforced server-side on every Route Handler and RPC with deny-by-default semantics.
- **Advanced Live Inbox v2.0**:
  - 3-panel resizable Desktop workspace, Tablet slide-over drawer, and true Mobile Master-Detail (`100dvh` + Safe Area).
  - Unified 4-state conversation lifecycle (`OPEN`, `PENDING`, `RESOLVED`, `ARCHIVED`) with `CONVERSATION_REOPENED` event logging.
  - Atomic assignment & status updates with Optimistic Locking (`version` -> `409 Conflict` resync) and advisory-only Presence indicators.
  - Unified bottom Message Composer with Customer Reply vs. private Internal Notes, `/` Slash Macros, per-conversation multi-tab Draft sync (`BroadcastChannel` + timestamp merge), `SENDING/SENT/FAILED` + Retry preserving `idempotency_key`, and drag-and-drop attachments.
- **Pro Widget Color & Module Studio**:
  - Full HEX / RGB / HSL color picker + Opacity slider + real-time WCAG 2.2 AA auto-contrast ratio check.
  - 5 launcher styles (`bubble`, `squircle`, `pill`, `card`, `tab`), Dark/Light widget theme, 5 modular ON/OFF toggles, Draft/Publish workflow, and Version History Rollback.
- **Safe Selectable Departments**:
  - Default departments are toggled via Bento checkbox cards (never accidentally deleted), alongside custom department creation with custom accessible specialist dropdowns.
- **Sub-3KB Isolated Embeddable Widget (`public/widget.js` + `/widget/[siteKey]`)**:
  - Zero-dependency async loader rendering inside a sandboxed `iframe` with strict `postMessage` origin validation, `site_domains` enforcement, bearer-hashed visitor sessions, and Server-Mediated SSE (`is_internal_note = false` enforced server-side).
- **Bilingual RTL/LTR & Theme System**:
  - Persian (`fa`, RTL, `IRANSansX` / `IRANSans` priority) and English (`en`, LTR, `Inter`), Dark default + Light theme, CSS Logical Properties throughout, and WCAG 2.2 AA contrast tokens.

---

## Architecture Overview

```text
Request -> Next.js Proxy (@supabase/ssr cookie sync)
        -> Route Handler (Node.js runtime)
        -> CSRF Origin & Sec-Fetch-Site Guard
        -> Distributed Rate Limiter (Upstash Redis / PG Atomic RPC)
        -> Strict Zod v4 DTO Validation (Anti-Mass Assignment)
        -> Server Auth + Tenant RBAC Resolver (workspace_members / site_members)
        -> Domain Service / Atomic PostgreSQL RPC
        -> Supabase PostgreSQL (Strict RLS + Transactional Outbox)
```

### Folder Structure

```text
pingdesk/
├── public/
│   ├── widget.js                       # Sub-3KB zero-dependency async widget loader
│   └── fonts/                          # Drop licensed IRANSansX .woff2 files here
├── supabase/
│   ├── migrations/
│   │   ├── 0001_core_multitenancy.sql               # Workspaces, sites, RBAC, OTP, rate limits, audit logs
│   │   ├── 0002_inbox_widget_sla_outbox.sql         # Inbox, departments, studio, SLA, outbox
│   │   ├── 0003_atomic_rpcs_and_rls.sql             # Atomic PG RPCs + strict RLS policies
│   │   ├── 0004_remediation_rpc_rls_outbox.sql      # Hardened SECURITY DEFINER RPCs, RLS, outbox lease fencing
│   │   └── 0005_pre_staging_completion.sql          # Live widget bootstrap, dynamic CSP domains, atomic invitations
│   └── seed/dev_seed.sql
├── src/
│   ├── proxy.ts                        # Next.js 16 session refresh & route guard
│   ├── config/                         # env.public.ts, env.server.ts, permissions.ts
│   ├── types/domain.ts                 # Strict domain types & status transition matrix
│   ├── lib/
│   │   ├── errors/app-error.ts         # Redacted safe API error envelope (masks 5xx)
│   │   ├── logging/                    # Structured JSON logger with deep secret redaction
│   │   ├── rate-limit/                 # Upstash Redis + PostgreSQL RPC distributed limiter
│   │   ├── security/                   # otp-crypto, csrf, file-validation, domain-validator, visitor-token
│   │   ├── supabase/                   # Browser, Server SSR, and server-only Admin clients
│   │   ├── notifications/              # Resend bilingual transactional OTP email service
│   │   ├── validation/schemas.ts       # Strict Zod v4 DTOs
│   │   ├── i18n/dictionaries.ts        # FA / EN dictionaries
│   │   └── utils/                      # Color/WCAG math & multi-tab draft store
│   ├── services/auth/                  # Email + HMAC OTP state machine
│   ├── components/                     # Design System v2.0 UI catalog, Brand Logo & Shells
│   ├── features/                       # Live Inbox (13 components), Widget Studio, Team, WidgetApp
│   └── app/                            # Public, Auth, Onboarding, Dashboard, Widget & API v1 routes
└── tests/unit/                         # Comprehensive security, RBAC, crypto, CSRF & domain tests
```

---

## Embedding the Widget

```html
<script
  src="https://your-pingdesk-domain.com/widget.js"
  data-site="pk_live_your_site_key"
  async
></script>
```

Supports Next.js (`next/script`), React, Plain HTML, and WordPress (`wp_footer`).

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and supply your real credentials:
   - `NEXT_PUBLIC_APP_URL`
   - `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only; accepts Supabase `sb_secret_...` or legacy service_role JWT)
   - `OTP_HMAC_SECRET` & `VISITOR_TOKEN_HMAC_SECRET` (minimum 32 random chars each)
   - `RESEND_API_KEY` & `EMAIL_FROM`
   - `WORKER_CRON_SECRET` (minimum 32 random chars)
   - `ATTACHMENTS_ANTIVIRUS_ENABLED` (default `"false"` — keep disabled until a real antivirus engine is integrated)
   - Optional: `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (falls back automatically to PostgreSQL atomic RPC rate limiting)

3. **Apply SQL migrations to Supabase:**
   Run all five SQL files in `supabase/migrations/` in strict order (`0001` -> `0002` -> `0003` -> `0004` -> `0005`) using Supabase CLI (`supabase db push`) or the Supabase SQL Editor. Migration `0004` ensures the private `attachments` Storage bucket exists (`public = false`).

---

## Vercel Hobby Deployment, Cron Scheduling & Temporary Attachment Deferment

### Outbox Worker Scheduling (Vercel Hobby Compatible)
Vercel Hobby restricts built-in Vercel Cron Jobs to daily schedules only (per-minute schedules fail Hobby deployments). Therefore, `vercel.json` intentionally contains no `crons` entries, and periodic processing of `/api/v1/worker/outbox` is driven externally via GitHub Actions (`.github/workflows/outbox-worker-cron.yml`):

- **Schedule**: Every 5 minutes (`*/5 * * * *`) plus manual `workflow_dispatch` trigger.
- **Concurrency Lock**: `cancel-in-progress: false` prevents overlapping scheduled runs from piling up.
- **Authentication**: Sends `Authorization: Bearer <WORKER_CRON_SECRET>` over HTTPS (`POST /api/v1/worker/outbox`). Query-parameter secrets are rejected with `401`.
- **Required GitHub Actions Repository Secrets**:
  - `PINGDESK_APP_URL`: Deployed HTTPS base URL (e.g., `https://your-app.vercel.app`)
  - `WORKER_CRON_SECRET`: Identical value to Vercel's `WORKER_CRON_SECRET` environment variable
- **Operational Note**: GitHub Actions `schedule` triggers are best-effort and may experience 3–15 minute delays under GitHub load; use manual `workflow_dispatch` for immediate runs, or migrate to Vercel Pro / QStash when sub-minute SLAs are required.

### Temporary Attachment Upload Deferment
Because a real antivirus/malware scanning engine (e.g., ClamAV or a managed cloud AV service) is not integrated yet, attachment uploads and downloads are temporarily disabled via the server-side feature gate `ATTACHMENTS_ANTIVIRUS_ENABLED` (default `"false"`):

- `POST /api/v1/uploads` and `POST /api/v1/settings/profile/avatar` return `HTTP 503` with machine-readable code `ATTACHMENTS_DISABLED` (`Cache-Control: no-store`).
- `GET /api/v1/uploads` blocks `PENDING_SCAN` (`409`), `INFECTED`/`FAILED` (`403`), and denies signed URLs (`503 ATTACHMENTS_DISABLED`) while real AV scanning is disabled.
- MIME, Magic Bytes, extension, and EICAR checks remain active as structural validation layers only and are **not** treated as a replacement for antivirus scanning.
- The private `attachments` bucket, database tables (`message_attachments`), and Outbox processor integration points are preserved intact for future antivirus hookup.

4. **(Optional) Add licensed `IRANSansX` fonts:**
   Place `IRANSansX-Regular.woff2`, `IRANSansX-Medium.woff2`, and `IRANSansX-Bold.woff2` in `public/fonts/`.

5. **Run locally:**
   ```bash
   npm run dev
   ```

---

## Verification & Quality Gates

```bash
npm run format:check   # Prettier check
npm run typecheck      # TypeScript strict (noUncheckedIndexedAccess, exactOptionalPropertyTypes)
npm run lint           # ESLint (zero warnings/errors)
npm run test           # Vitest unit & security test suite
npm run build          # Production Next.js build
npm audit              # Dependency vulnerability audit
```
