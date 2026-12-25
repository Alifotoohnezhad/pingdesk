# گزارش دقیق پیاده‌سازی فاز ۱ — زیرساخت، TypeScript Strict و امنیت پایه **PingDesk**

این فایل برای بررسی دقیق تک‌تک کارهایی است که در **فاز ۱** انجام شده تا بتوانی هر فایل را مستقل بررسی و تایید کنی.

---

## ۱. بررسی تطابق ۵ محور اصلی پیش از کدنویسی
پیش از ایجاد فایل‌ها، ۵ محور زیر با مستندات نهایی v2.0 تطبیق داده شد و هیچ تناقضی وجود نداشت:
1. **Workspace Multi-Tenancy:** ساختار دو سطحی `workspaces → sites` و عضویت دو سطحی آماده و در `TenantContext` و `permissions.ts` لحاظ شده است.
2. **Auth & Realtime:** منطبق بر الگوی رسمی `@supabase/ssr` + چالش `OTP_PENDING` سرورمحور بدون Session پیش‌ازموعد + `HMAC-SHA256` برای OTP + تفکیک TOTP رسمی Supabase.
3. **RLS & RBAC:** هر ۵ نقش (`OWNER`, `ADMIN`, `SUPERVISOR`, `AGENT`, `VIEWER`) به صورت متمرکز و Deny-by-Default تعریف شدند.
4. **Background Jobs:** کلید `WORKER_CRON_SECRET` و طراحی Transactional Outbox آماده اجرای فاز ۲ است.
5. **TypeScript Strict:** هر ۵ فلگ اجباری (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`) در `tsconfig.json` فعال شدند و قانون `@typescript-eslint/no-explicit-any: "error"` در ESLint ست شد.

---

## ۲. لیست کامل فایل‌های ساخته‌شده در فاز ۱ و وظیفه هر کدام

| مسیر فایل | وظیفه دقیق و دلیل مهندسی |
|---|---|
| `package.json` | تعریف اسکریپت‌های استاندارد (`typecheck`, `lint`, `test`, `format:check`, `build`, `check:all`) و فقط پکیج‌های ضروری بدون کتابخانه اضافه |
| `tsconfig.json` | فعال‌سازی هر ۵ فلگ TypeScript Strict + منع `allowJs` + Path Alias `@/*` |
| `next.config.ts` | غیرفعال کردن هدر `X-Powered-By`، تنظیم هدرهای امنیتی (`CSP`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS` در تولید) و `X-Frame-Options: DENY` + `frame-ancestors 'none'` برای تمام مسیرهای غیر از `/widget/*` |
| `eslint.config.mjs` | قوانین Next.js Core Web Vitals + TypeScript + ممنوعیت `any` و اجبار `import type` |
| `vitest.config.ts` | پیکربندی اجرای سریع تست‌های واحد با پشتیبانی از `@/*` |
| `.env.example` | لیست کامل متغیرهای محیطی با تفکیک دقیق متغیرهای عمومی (`NEXT_PUBLIC_*`) از محرمانه سرور (بدون هیچ مقدار واقعی) |
| `src/config/env.ts` | اعتبارسنجی Runtime متغیرهای محیطی با **Zod**؛ جلوگیری از بالا آمدن سرور Production در نبود کلیدهای امنیتی حیاتی |
| `src/config/permissions.ts` | ماتریس متمرکز RBAC برای ۵ نقش (`OWNER/ADMIN/SUPERVISOR/AGENT/VIEWER`) + `hasPermission` (Deny-by-Default) + `canManageTargetRole` (جلوگیری از ارتقای غیرمجاز به Owner) |
| `src/types/domain.ts` | تایپ‌های مرکزی دامنه و **Discriminated Unions** برای `AuthState`، چرخه عمر ۴ حالته یکپارچه گفتگو (`OPEN/PENDING/RESOLVED/ARCHIVED`)، `isAllowedStatusTransition`، وضعیت پیام (`SENDING/SENT/FAILED`) و ساختار استاندارد `ApiResponse<T>` |
| `src/lib/errors/app-error.ts` | کلاس خطای استاندارد `AppError` و مبدل `toSafeApiError` که هرگز Stack Trace یا خطای خام دیتابیس را به کاربر برنمی‌گرداند |
| `src/lib/logging/logger.ts` | لاگر JSON ساختاریافته همراه با **PII & Secret Redaction** بازگشتی (حذف خودکار `password`, `otp`, `token`, `secret`, `cookie`, `authorization` از لاگ‌ها) |
| `src/lib/security/otp-crypto.ts` | تولید کد ۶ رقمی با `crypto.randomInt` + محاسبه **`HMAC-SHA256`** مقید به `secret + challengeId + normalizedEmail` + مقایسه `crypto.timingSafeEqual` (مقاوم در برابر حملات Brute-Force آفلاین و Timing Attack) |
| `src/lib/security/csrf.ts` | بررسی تطابق `Origin/Referer` برای درخواست‌های تغییردهنده مبتنی بر کوکی + `sanitizeRedirectPath` برای جلوگیری از Open Redirect |
| `src/lib/security/file-validation.ts` | بررسی **Magic Bytes** فایل‌ها (PNG, JPEG, WebP, PDF, TXT)، مسدودسازی قطعی `SVG`، `HTML` و فایل‌های اجرایی، پاکسازی نام فایل ضد Path Traversal و ساخت مسیر ایزوله `workspaceId/siteId/conversationId/uuid.ext` |
| `src/lib/rate-limit/rate-limiter.ts` | قرارداد `DistributedRateLimiter` و تعریف سیاست‌های نرخ درخواست برای ثبت‌نام، ورود، OTP، ویجت و آپلود (بدون `Map` حافظه‌ای در تولید) |
| `src/app/globals.css` | پیاده‌سازی دقیق توکن‌های رنگی تاییدشده **Design System v2.0** (دارک و لایت + کنتراست `6.29:1` روی `#4F46E5` + `prefers-reduced-motion` + CSS Logical Properties) |
| `src/components/brand/PingDeskLogo.tsx` | لوگوی وکتور اختصاصی PingDesk با شناسه‌های یکتا (`useId`) برای جلوگیری از تداخل SVG |
| `src/app/api/v1/health/route.ts` | مسیر بررسی سلامت و آمادگی سیستم (بدون افشای مقادیر محرمانه) |
| `tests/unit/*.test.ts` | ۳ سوئیت تست واحد برای اعتبارسنجی `.env`، ماتریس RBAC و انتقال وضعیت گفتگو، OTP HMAC، CSRF، Magic Bytes/SVG Blocking، لاگ Redaction و خطای امن |

---

## ۳. نتیجه واقعی تست‌ها و بررسی‌های فاز ۱ (Verified)
- **`npm run typecheck` (`tsc --noEmit` با هر ۵ فلگ Strict):** ✅ موفق (`EXIT 0`)
- **`npm run lint` (`eslint .` با منع کامل `any`):** ✅ موفق (`EXIT 0`)
- **`npm run test` (`vitest run`):** ✅ **۳ فایل تست / ۱۱ تست موفق** (`permissions.test.ts`, `env.test.ts`, `security.test.ts`)
- **`npm run build` (`next build` — Next.js 16.5.1 Turbopack):** ✅ بیلد Production موفق (`EXIT 0`)

### نکات و موارد باقی‌مانده شفاف (بدون مخفی‌کاری)
- در خروجی `npm install` تعداد ۴ هشدار آسیب‌پذیری در وابستگی‌های غیرمستقیم (`npm audit`) گزارش شد که در **فاز ۹ (Security Hardening)** بررسی و با `overrides`/به‌روزرسانی امن برطرف خواهند شد.
- متغیرهای واقعی Supabase و Resend هنوز در `.env.local` ست نشده‌اند (در فاز ۲ و ۳ متصل می‌شوند).

---

## ۴. گام بعدی (فاز ۲)
پس از تایید گزارش فاز ۱ توسط تو، وارد **فاز ۲ (Database Schema, Migrations, Composite FKs, Atomic RPCs, Transactional Outbox & RLS)** می‌شویم و تمام مهاجرت‌های SQL و تست‌های ایزوله‌سازی Multi-Tenant را پیاده می‌کنیم.
