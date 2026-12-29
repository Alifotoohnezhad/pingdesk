# PingDesk Production Deployment Guide

This guide covers deploying PingDesk cleanly on **Vercel (Hobby or Pro)** with **Supabase Cloud**, **Resend**, and **GitHub Actions** for scheduled Outbox Worker execution.

---

## 1. Provision Supabase Cloud

1. Create a Supabase project in your preferred region.
2. Open **Project Settings → API** and collect:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `Publishable Key` (`sb_publishable_...`) → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `Secret Key` (`sb_secret_...`) → `SUPABASE_SERVICE_ROLE_KEY` (server-only)
3. Open **SQL Editor** and execute all six migrations in strict order (`0001` → `0006`):
   - `supabase/migrations/0001_core_multitenancy.sql`
   - `supabase/migrations/0002_inbox_widget_sla_outbox.sql`
   - `supabase/migrations/0003_atomic_rpcs_and_rls.sql`
   - `supabase/migrations/0004_remediation_rpc_rls_outbox.sql`
   - `supabase/migrations/0005_pre_staging_completion.sql`
   - `supabase/migrations/0006_subscription_plans_catalog.sql`
4. Under **Authentication → URL Configuration**:
   - Set **Site URL** to your production HTTPS URL (e.g., `https://pingdesk-two.vercel.app`).
   - Add `https://your-domain.vercel.app/**` to **Redirect URLs**.

---

## 2. Generate Cryptographic Secrets

Generate three independent 64-character hex secrets (never reuse values across secrets):

```bash
node -e "for (const k of ['OTP_HMAC_SECRET','VISITOR_TOKEN_HMAC_SECRET','WORKER_CRON_SECRET']) console.log(k + '=' + require('crypto').randomBytes(32).toString('hex'))"
```

---

## 3. Configure Resend Email Delivery

1. Create an API key in [Resend](https://resend.com) → `RESEND_API_KEY`.
2. Set `EMAIL_FROM`:
   - Testing / Free tier without custom domain: `PingDesk Security <onboarding@resend.dev>`
   - Production with verified domain: `PingDesk Security <security@yourdomain.com>`

---

## 4. Deploy to Vercel

Import the GitHub repository into Vercel (`Framework: Next.js`, `Production Branch: main`, default install/build commands).

Configure the following environment variables for **Production** (and **Preview** if using preview deployments):

| Variable | Type | Required | Notes |
| :--- | :--- | :---: | :--- |
| `NEXT_PUBLIC_APP_NAME` | Config | Yes | `PingDesk` |
| `NEXT_PUBLIC_APP_URL` | Config | Yes | Exact deployed HTTPS origin (no trailing slash) |
| `NEXT_PUBLIC_SUPABASE_URL` | Config | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Config | Yes | Supabase publishable key |
| `EMAIL_FROM` | Config | Yes | Sender address verified in Resend |
| `ATTACHMENTS_ANTIVIRUS_ENABLED` | Config | Yes | Keep `false` until real AV scanner is integrated |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret | Yes | Server-only Supabase secret key |
| `OTP_HMAC_SECRET` | Secret | Yes | 32+ random chars |
| `VISITOR_TOKEN_HMAC_SECRET` | Secret | Yes | 32+ random chars |
| `WORKER_CRON_SECRET` | Secret | Yes | 32+ random chars |
| `RESEND_API_KEY` | Secret | Yes | Resend API key |
| `UPSTASH_REDIS_REST_URL` | Secret | Optional | Omit to use PostgreSQL RPC rate-limit fallback |
| `UPSTASH_REDIS_REST_TOKEN` | Secret | Optional | Omit to use PostgreSQL RPC rate-limit fallback |

> Do **not** wrap values in quotes inside the Vercel Environment Variables UI.

---

## 5. Enable Scheduled Outbox Worker (Vercel Hobby Compatible)

Vercel Hobby restricts built-in Cron Jobs to daily schedules. PingDesk runs periodic outbox processing via `.github/workflows/outbox-worker-cron.yml`:

1. Open GitHub → **Settings → Secrets and variables → Actions → Repository secrets**.
2. Add two repository secrets:
   - `PINGDESK_APP_URL`: Your deployed HTTPS URL (e.g., `https://pingdesk-two.vercel.app`)
   - `WORKER_CRON_SECRET`: Exact same value configured in Vercel
3. Open **Actions → PingDesk Outbox Worker Cron → Run workflow** to verify an immediate `200 OK` execution.

---

## 6. Post-Deployment Verification Checklist

1. **Liveness Probe:** `GET /api/v1/health` → `200 OK` with `envValid: true`, `supabaseConfigured: true`, `resendConfigured: true`.
2. **Readiness Probe:** `GET /api/v1/health?check=ready` → `200 OK` with `databaseStatus: "ok"`.
3. **SEO & Social Preview:** Verify `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/icon.svg`, and `/og-cover.png` all return `200 OK`.
4. **End-to-End Smoke Test:** Register an account, verify the 6-digit email OTP, create a workspace & site, invite a teammate, customize the widget in Studio, and test embedding on an allowed domain.
