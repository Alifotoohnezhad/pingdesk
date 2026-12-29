# PingDesk Architecture Guide

This document describes the modular-monolith architecture, multi-tenant data isolation model, request lifecycle, database migration chain, and real-time / background processing subsystems of **PingDesk**.

---

## 1. High-Level Request Pipeline

Every authenticated API mutation passes through seven layered security and reliability gates before touching persistent state:

```mermaid
sequenceDiagram
  autonumber
  participant C as Browser / Widget
  participant P as Next.js Proxy (src/proxy.ts)
  participant R as Route Handler (Node.js)
  participant L as Rate Limiter (Redis / PG RPC)
  participant A as Auth & RBAC Resolver
  participant D as Supabase PostgreSQL (RLS + RPC)

  C->>P: HTTPS Request (HttpOnly Cookie or Visitor Token)
  P->>R: Session Sync / Dynamic Widget CSP
  R->>R: CSRF Origin & Sec-Fetch-Site Validation
  R->>L: Distributed Sliding-Window Check
  R->>R: Strict Zod v4 DTO Schema Parsing
  R->>A: Verify User + Workspace/Site Membership + Role
  A->>D: Execute Atomic SECURITY DEFINER RPC or RLS Query
  D-->>C: Standard Envelope { success, data, meta, error }
```

---

## 2. Dual-Level Multi-Tenancy (`Workspaces -> Sites`)

PingDesk models organizations at two explicit levels:

1. **Workspace (Level 1 Tenant):** Owns billing plan (`workspace_subscriptions`), global members (`workspace_members`), audit logs (`audit_logs`), and one or more websites.
2. **Site (Level 2 Tenant):** Represents an individual website/app with its own `site_key`, allowed embed hostnames (`site_domains`), widget configuration (`widget_configs` + `widget_config_versions`), departments (`departments`), canned responses (`macros`), site-level members (`site_members`), conversations (`conversations`), and messages (`messages`).

Every child table carries a composite foreign key `(workspace_id, site_id) REFERENCES public.sites(workspace_id, id)` so cross-tenant references are impossible even at the relational integrity layer.

---

## 3. Repository Map

```text
pingdesk/
├── .github/workflows/
│   └── outbox-worker-cron.yml         # 5-min Vercel Hobby external cron for /api/v1/worker/outbox
├── docs/
│   ├── ARCHITECTURE.md                # System architecture & migration guide
│   ├── SECURITY.md                    # Security model, RBAC matrix & threat mitigations
│   └── DEPLOYMENT.md                  # Supabase + Vercel + Resend + GitHub Actions runbook
├── public/
│   ├── widget.js                      # Sub-3KB zero-dependency async embeddable loader
│   ├── og-cover.png                   # 1200x630 OpenGraph / Twitter / README hero banner
│   ├── icon-192.png & icon-512.png    # PWA manifest icons
│   └── fonts/                         # Optional self-hosted licensed IRANSansX .woff2 fonts
├── supabase/migrations/
│   ├── 0001_core_multitenancy.sql
│   ├── 0002_inbox_widget_sla_outbox.sql
│   ├── 0003_atomic_rpcs_and_rls.sql
│   ├── 0004_remediation_rpc_rls_outbox.sql
│   ├── 0005_pre_staging_completion.sql
│   └── 0006_subscription_plans_catalog.sql
├── src/
│   ├── proxy.ts                       # Next.js 16 session refresh, route guards & dynamic widget CSP
│   ├── config/                        # env.public.ts, env.server.ts, permissions.ts
│   ├── lib/
│   │   ├── data/server-loaders.ts     # Authenticated SSR & ISR loaders
│   │   ├── errors/                    # Safe masked API error envelope + bilingual error localizer
│   │   ├── logging/                   # Structured JSON logger with deep redaction
│   │   ├── notifications/             # Bilingual Resend OTP email delivery
│   │   ├── outbox/                    # Outbox worker engine, lease fencing & event processors
│   │   ├── rate-limit/                # Upstash Redis + PostgreSQL RPC fallback limiter
│   │   ├── security/                  # CSRF, HMAC OTP, visitor tokens, domain & file validators
│   │   ├── seo/metadata.ts            # Canonical metadata, OpenGraph, Twitter & robots helper
│   │   ├── supabase/                  # Browser, SSR Server, and server-only Admin clients
│   │   ├── validation/schemas.ts      # Strict Zod v4 DTO contracts
│   │   └── widget/                    # Dynamic CSP builder & SSE stream manager
│   ├── services/auth/                 # Email + HMAC OTP & recovery state machine
│   ├── components/                    # Design System v2.0 UI primitives, shells & brand logo
│   ├── features/                      # Live Inbox, Widget Studio, Team, Macros, Profile, Demo, WidgetApp
│   └── app/                           # App Router pages, metadata routes (robots/sitemap/manifest) & API v1
└── tests/
    ├── unit/                          # 22 Vitest unit & security test suites (111 tests)
    └── integration/                   # Real PostgreSQL 19 RLS, RPC & Outbox verification suite
```

---

## 4. Forward-Only Database Migrations (`0001`–`0006`)

| Migration | Purpose |
| :--- | :--- |
| `0001_core_multitenancy.sql` | Profiles, workspaces, sites, allowed domains, membership tables, subscriptions, plans, OTP challenges, distributed rate-limit buckets, and audit logs. |
| `0002_inbox_widget_sla_outbox.sql` | Departments, widget config & version history, conversations, messages, attachments, macros, SLA policies, notifications, and transactional `outbox_events`. |
| `0003_atomic_rpcs_and_rls.sql` | Initial atomic PL/pgSQL RPCs, strict Row Level Security policies across all tenant tables, Realtime channel policies, and private Storage policies. |
| `0004_remediation_rpc_rls_outbox.sql` | Hardened `SECURITY DEFINER` ownership, pinned `search_path`, revoked unintended grants/default privileges, atomic outbox `SKIP LOCKED` + lease fencing RPCs, and private `attachments` bucket setup. |
| `0005_pre_staging_completion.sql` | Minimized `get_public_widget_bootstrap`, server-only `get_widget_csp_domains`, atomic `create_workspace_atomic` and `create_site_atomic` (seeding version 1 history), and atomic single-use `accept_site_invitation_atomic`. |
| `0006_subscription_plans_catalog.sql` | Canonical reference catalog rows for `FREE`, `PRO`, `TEAM`, and `ENTERPRISE` subscription plans (`ON CONFLICT (id) DO NOTHING`). |

---

## 5. Real-Time & Background Processing

- **Agent Live Inbox:** Connects to authenticated Supabase Realtime channels (`site:<uuid>:inbox`, `site:<uuid>:conv:<uuid>`, `site:<uuid>:agent:<uuid>`) authorized by PostgreSQL RLS policies on `realtime.messages`.
- **Public Widget Visitors:** Connects to server-mediated SSE (`GET /api/v1/widget/[siteKey]/stream`) with `Last-Event-ID` replay, site-bound HMAC visitor tokens, connection caps, and strict server-side filtering (`is_internal_note = false`).
- **Transactional Outbox Worker:** `POST /api/v1/worker/outbox` claims batches via `claim_outbox_events_atomic` (`FOR UPDATE SKIP LOCKED`), verifies lease-fencing tokens on completion/retry, applies exponential backoff with jitter, and transitions poison events to `DEAD_LETTER` after max attempts.
