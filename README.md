<div align="center">
  <a href="https://pingdesk-two.vercel.app">
    <img src="public/og-cover.png" alt="PingDesk — Multi-Tenant Live Support Inbox & Sub-3KB Chat Widget" width="100%" />
  </a>

  <h1>PingDesk</h1>

  <p>
    <strong>Multi-Tenant Real-Time Customer Support Platform &amp; Sub-3KB Modular Embeddable Chat Widget</strong>
  </p>

  <p>
    Built with Next.js 16 (App Router), React 19, TypeScript Strict, Tailwind CSS v4, Supabase (PostgreSQL + RLS + Auth + Realtime + Storage), Resend, and Upstash Redis.
  </p>

  <p>
    <a href="https://pingdesk-two.vercel.app">
      <img src="https://img.shields.io/badge/Live_App-pingdesk--two.vercel.app-4F46E5?style=for-the-badge&logo=vercel&logoColor=white" alt="Live App" />
    </a>
    <a href="https://pingdesk-two.vercel.app/demo">
      <img src="https://img.shields.io/badge/Interactive_Demo-Try_Now-10B981?style=for-the-badge&logo=sparkles&logoColor=white" alt="Interactive Demo" />
    </a>
    <img src="https://img.shields.io/badge/Next.js-16.5-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript Strict" />
    <img src="https://img.shields.io/badge/Supabase-PostgreSQL_RLS-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-6366F1?style=for-the-badge" alt="MIT License" />
    </a>
  </p>

  <p>
    <a href="#key-features">Features</a> •
    <a href="#architecture">Architecture</a> •
    <a href="#security-engineering">Security</a> •
    <a href="#embedding-the-widget">Widget Embed</a> •
    <a href="#local-development">Local Setup</a> •
    <a href="docs/DEPLOYMENT.md">Deployment Guide</a>
  </p>
</div>

---

## Live Preview

- **Production Application:** [https://pingdesk-two.vercel.app](https://pingdesk-two.vercel.app)
- **Interactive Sandbox (No Sign-Up Required):** [https://pingdesk-two.vercel.app/demo](https://pingdesk-two.vercel.app/demo) — explore both **Owner Mode** and **Support Agent Mode** with live inbox, warm handoffs, macros, widget studio, analytics, and profile settings.
- **Widget Installation Guide:** [https://pingdesk-two.vercel.app/install](https://pingdesk-two.vercel.app/install)

---

## Key Features

| Module | What It Delivers |
| :--- | :--- |
| **Dual-Level Multi-Tenancy** | Strict `Workspace -> Site` isolation enforced with composite PostgreSQL foreign keys and Row Level Security across tables, Realtime channels, and private Storage buckets. |
| **Live Inbox v2.0** | 3-panel resizable Desktop layout, Tablet drawer, and Mobile Master-Detail (`100dvh`). Supports Customer Replies vs. private **Internal Notes**, `/` Slash Macros, Warm Handoff between departments, multi-tab Draft sync (`BroadcastChannel`), optimistic locking (`409 Conflict` resync), and idempotent retries. |
| **Sub-3KB Embeddable Widget** | Zero-dependency async loader (`public/widget.js`) mounting a sandboxed `iframe` (`/widget/[siteKey]`) with dynamic per-site CSP `frame-ancestors`, site-bound HMAC visitor tokens, and Server-Mediated SSE (`is_internal_note = false` guaranteed server-side). |
| **Pro Widget Color & Module Studio** | Full HEX/RGB/HSL picker + opacity + live WCAG 2.2 AA contrast checker, 5 launcher styles (`bubble`, `squircle`, `pill`, `card`, `tab`), Dark/Light widget themes, modular feature toggles, atomic Draft/Publish workflow, and Version History Rollback. |
| **Teams, Departments & Canned Macros** | 5-role server-enforced RBAC (`OWNER`, `ADMIN`, `SUPERVISOR`, `AGENT`, `VIEWER`), protected default departments, custom departments, one-time SHA-256 hashed invitation links, and personal/shared `/` macros. |
| **Two-Step Email + HMAC OTP & TOTP MFA** | Mandatory 6-digit single-use email OTP (`HMAC-SHA256`, 5-minute TTL, 5-attempt cap, atomic SQL consumption via `consume_otp_challenge_atomic`), zero session creation in `OTP_PENDING`, `@supabase/ssr` `HttpOnly` cookies, global session revocation, and native Supabase TOTP MFA (`AAL1 -> AAL2`). |
| **Analytics, SLA & Diagnostics** | Role-scoped analytics via `get_site_analytics_summary`, First Response Time (FRT), CSAT, active conversation metrics, and widget health diagnostics. |
| **Bilingual RTL / LTR & Design System v2.0** | Native Persian (`fa`, RTL, `IRANSansX`) and English (`en`, LTR, `Inter`), Dark default + Light theme, CSS Logical Properties throughout, and WCAG 2.2 AA contrast tokens. |

---

## Architecture

```mermaid
flowchart LR
  Visitor["Visitor Browser\n(public/widget.js + iframe)"] -->|Dynamic CSP + Visitor Token| Proxy["Next.js 16 Proxy\n(src/proxy.ts)"]
  Agent["Agent / Owner Browser\n(Dashboard & Live Inbox)"] -->|HttpOnly SSR Session| Proxy
  Proxy --> API["Next.js Route Handlers\n(CSRF + Zod v4 + RBAC)"]
  API --> RL["Distributed Rate Limiter\n(Upstash Redis / PG RPC)"]
  API --> DB["Supabase PostgreSQL\n(Strict RLS + Atomic RPCs)"]
  DB --> RT["Supabase Realtime\n(Private Site Channels)"]
  API --> SSE["Widget SSE Stream\n(Public Messages Only)"]
  Cron["GitHub Actions Cron\n(Bearer WORKER_CRON_SECRET)"] --> Worker["Outbox Worker\n(SKIP LOCKED + Lease Fencing)"]
  Worker --> DB
  API --> Resend["Resend Transactional Email\n(Bilingual OTP)"]
```

Deep-dive documentation:
- **[Architecture & Database Migrations (`0001`–`0006`)](docs/ARCHITECTURE.md)**
- **[Security Model & RBAC Matrix](docs/SECURITY.md)**
- **[Production Deployment Runbook (Vercel Hobby + Supabase + GitHub Actions)](docs/DEPLOYMENT.md)**
- **[Implementation Status Matrix](PROJECT_STATUS.md)**

---

## Security Engineering

- **Defense-in-Depth Authorization:** Every mutation runs through CSRF Origin/`Sec-Fetch-Site` verification, distributed rate limiting, strict Zod v4 schemas (rejecting mass-assignment fields), server-side `requireTenantPermission`, atomic PostgreSQL RPCs, and row-level security policies.
- **No Unprotected Direct Mutations:** Critical state transitions (workspace creation, site bootstrap + version 1 history, widget draft/publish/rollback, conversation assignment/status transitions, OTP verification, and invitation acceptance) execute inside hardened `SECURITY DEFINER` RPCs with pinned `search_path = pg_catalog, public`.
- **Dynamic Per-Site Widget CSP:** `/widget/[siteKey]` serves `Content-Security-Policy: frame-ancestors ...` derived exclusively from verified `site_domains` rows in PostgreSQL (fail-closed to `'none'` for paused sites, suspended workspaces, or unregistered origins).
- **Fail-Closed Attachment Gate:** Until a dedicated antivirus engine (e.g., ClamAV or cloud malware scanner) is connected, `ATTACHMENTS_ANTIVIRUS_ENABLED="false"` enforces `HTTP 503 ATTACHMENTS_DISABLED` on upload routes and denies downloads for unscanned files while keeping private Storage and structural MIME/Magic-Byte validation intact.
- **Structured Redacted Logging:** JSON logs include request correlation IDs and automatically redact secrets, tokens, cookies, and emails.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework & UI** | Next.js `16.5.1` (App Router, Turbopack), React `19.3`, TypeScript Strict, Tailwind CSS v4, Lucide Icons |
| **Database & Auth** | Supabase PostgreSQL (Migrations `0001`–`0006`), Row Level Security, Atomic PL/pgSQL RPCs, `@supabase/ssr`, Supabase Auth (TOTP MFA) |
| **Realtime & Streaming** | Supabase Realtime private channels (Agents) + Server-Mediated SSE with `Last-Event-ID` replay (Widget Visitors) |
| **Validation & Security** | Zod v4, HMAC-SHA256 OTP & visitor tokens, Upstash Redis / PostgreSQL atomic rate limiting |
| **Email & Background Jobs** | Resend (bilingual FA/EN OTP emails), PostgreSQL Transactional Outbox with `SKIP LOCKED`, lease fencing, exponential backoff & dead-lettering |
| **Testing & CI/CD** | Vitest (111 unit/security tests + real PostgreSQL 19 RLS integration suite), ESLint, Prettier, Vercel Hobby + GitHub Actions Cron |

---

## Embedding the Widget

Add a single async `<script>` tag to any website (Next.js, React, Vue, WordPress, Shopify, Laravel, Django, or static HTML):

```html
<script
  src="https://pingdesk-two.vercel.app/widget.js"
  data-site="pk_live_your_site_key"
  async
></script>
```

> Register your website hostname under **Sites → Allowed Domains** in PingDesk so the server-side CSP `frame-ancestors` policy permits embedding on your domain.

---

## Local Development

### 1. Clone & Install

```bash
git clone https://github.com/Alifotoohnezhad/pingdesk.git
cd pingdesk
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials (never commit `.env.local`):

```bash
cp .env.example .env.local
```

Key variables:
- `NEXT_PUBLIC_APP_URL` — e.g. `http://localhost:3000`
- `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — server-only (`sb_secret_...` or legacy service role key)
- `OTP_HMAC_SECRET`, `VISITOR_TOKEN_HMAC_SECRET`, `WORKER_CRON_SECRET` — minimum 32 cryptographically random chars each
- `RESEND_API_KEY` & `EMAIL_FROM`
- `ATTACHMENTS_ANTIVIRUS_ENABLED="false"`
- Optional: `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (automatically falls back to PostgreSQL atomic RPC rate limiting when omitted)

### 3. Apply Database Migrations

Apply all six forward-only SQL migrations in strict order (`0001` through `0006`) via Supabase CLI (`supabase db push`) or the Supabase SQL Editor:

1. `supabase/migrations/0001_core_multitenancy.sql`
2. `supabase/migrations/0002_inbox_widget_sla_outbox.sql`
3. `supabase/migrations/0003_atomic_rpcs_and_rls.sql`
4. `supabase/migrations/0004_remediation_rpc_rls_outbox.sql`
5. `supabase/migrations/0005_pre_staging_completion.sql`
6. `supabase/migrations/0006_subscription_plans_catalog.sql`

### 4. Start the Dev Server

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) or probe readiness at `/api/v1/health?check=ready`.

---

## Verification & Quality Gates

```bash
npm run format:check   # Prettier formatting check
npm run typecheck      # TypeScript strict (noUncheckedIndexedAccess, exactOptionalPropertyTypes)
npm run lint           # ESLint (zero errors/warnings)
npm run test           # Vitest unit, security & PostgreSQL RLS test suite
npm run build          # Production Next.js Turbopack build
npm audit              # Dependency vulnerability audit
```

---

## License

Released under the [MIT License](LICENSE).
