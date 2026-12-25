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
│   │   ├── 0001_core_multitenancy.sql  # Workspaces, sites, RBAC, OTP, rate limits, audit logs
│   │   ├── 0002_inbox_widget_sla_outbox.sql # Inbox, departments, studio, SLA, outbox
│   │   └── 0003_atomic_rpcs_and_rls.sql     # Atomic PG RPCs + strict RLS policies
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
   - `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only)
   - `OTP_HMAC_SECRET` (minimum 32 random chars)
   - `RESEND_API_KEY` & `EMAIL_FROM`
   - `WORKER_CRON_SECRET`
   - Optional: `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (falls back automatically to PostgreSQL atomic RPC rate limiting)

3. **Apply SQL migrations to Supabase:**
   Run the three SQL files in `supabase/migrations/` in order (`0001` -> `0002` -> `0003`) using Supabase CLI (`supabase db push`) or the Supabase SQL Editor, then create a private Storage bucket named `attachments`.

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
