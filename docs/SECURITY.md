# PingDesk Security Architecture & Permission Model

Security in PingDesk is enforced by **defense in depth**: UI controls are convenience only; every authorization, tenant boundary, validation rule, and secret boundary is enforced server-side and inside PostgreSQL.

---

## 1. Role-Based Access Control (RBAC) Matrix

Roles are resolved from `workspace_members` and `site_members` on every request (`src/lib/security/server-auth.ts`). Suspended workspaces, paused sites (for visitor traffic), and revoked memberships lose access immediately.

| Capability | OWNER | ADMIN | SUPERVISOR | AGENT | VIEWER |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Manage workspace settings & billing | Yes | Yes | No | No | No |
| Create / pause sites & manage domains | Yes | Yes | No | No | No |
| Invite & manage team members (lower roles only) | Yes | Yes | No | No | No |
| Create / edit / toggle departments | Yes | Yes | No | No | No |
| Edit widget draft, publish & rollback versions | Yes | Yes | No | No | No |
| Read all site conversations | Yes | Yes | Yes | Assigned/Unassigned | Scoped Read |
| Reply to visitors & write internal notes | Yes | Yes | Yes | Yes | No |
| Assign / transfer / change conversation status | Yes | Yes | Yes | Assigned | No |
| Manage shared team macros (`/`) | Yes | Yes | Yes | No | No |
| Manage personal macros (`/`) | Yes | Yes | Yes | Yes | No |
| View site analytics summary (role-scoped RPC) | Yes | Yes | Yes | Scoped | Scoped |

---

## 2. Authentication, OTP & Session Lifecycle

1. **Identity Source of Truth:** Supabase Auth (`auth.users`) exclusively stores and verifies password hashes; PingDesk never stores plaintext passwords.
2. **Pre-Auth Isolation (`OTP_PENDING`):** Submitting valid credentials issues a short-lived `HttpOnly` challenge cookie (`pd_otp_challenge`) — **never** a full authenticated Supabase session — until the 6-digit email OTP is verified.
3. **Cryptographic OTP Binding:** Codes are hashed with length-prefixed `HMAC-SHA256` bound to `(challengeId, email, code)` using `OTP_HMAC_SECRET`, expire in 5 minutes, allow at most 5 attempts, and are consumed atomically via `consume_otp_challenge_atomic`.
4. **Signup Email Ownership:** New accounts are created with `email_confirm: false` and confirmed only after completing the `SIGNUP_VERIFY` OTP challenge.
5. **Session Storage & Global Revocation:** Active sessions use official `@supabase/ssr` cookies (`HttpOnly`, `SameSite=Lax`, `Secure` in production). Password recovery and global sign-out revoke sessions via Supabase Auth using a real JWT (`scope: "global"`).
6. **Optional TOTP MFA:** Users can enroll, challenge, verify, and unenroll authenticator-app TOTP factors directly via `supabase.auth.mfa` (`AAL1 -> AAL2`).

---

## 3. Embeddable Widget Security

- **Dynamic Per-Site CSP:** `src/proxy.ts` resolves registered `site_domains` through server-only RPC `get_widget_csp_domains` and emits `Content-Security-Policy: frame-ancestors ...` on `/widget/[siteKey]`. Client `Origin` headers are never echoed into CSP.
- **Data Minimization:** Public bootstrap (`get_public_widget_bootstrap`) returns only public visual settings and enabled departments — never `site_domains`, tenant IDs, or private agent records.
- **Cache Isolation:** Origin-sensitive widget config responses send `Cache-Control: private, no-store` and `Vary: Origin`.
- **Internal Note Isolation:** Public widget endpoints and SSE streams unconditionally filter `is_internal_note = false` server-side.

---

## 4. Attachment Security & Temporary Antivirus Gate

Because a real antivirus/malware scanning engine (such as ClamAV or a managed cloud AV service) is not yet attached, PingDesk operates **fail-closed**:

- `ATTACHMENTS_ANTIVIRUS_ENABLED` defaults to `"false"`.
- `POST /api/v1/uploads` and `POST /api/v1/settings/profile/avatar` return `HTTP 503` with machine-readable code `ATTACHMENTS_DISABLED`.
- `GET /api/v1/uploads` blocks `PENDING_SCAN` (`409`), `INFECTED`/`FAILED` (`403`), and refuses to issue signed URLs (`503`) while real AV scanning is disabled.
- Storage bucket `attachments` remains strictly private (`public = false`). Structural MIME, extension, file-size, path-traversal, Magic Bytes, and EICAR checks remain active as supplementary defense layers once an AV engine is wired in.

---

## 5. Reporting a Vulnerability

If you discover a security issue in PingDesk, please avoid posting exploit details in public issues. Open a private security advisory on GitHub or contact the maintainer directly so it can be verified and patched responsibly.
