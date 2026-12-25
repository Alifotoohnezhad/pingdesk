# راهنمای جامع پیاده‌سازی، معماری و بررسی پروژه PingDesk

این سند برای بررسی دقیق تمام بخش‌های پروژه **PingDesk** تهیه شده است تا بتوانید تک‌تک لایه‌ها (امنیت، احراز هویت، توکن‌ها، دیتابیس، APIها، رابط کاربری، ویجت قابل نصب، فونت فارسی و تست‌ها) را به صورت کامل ارزیابی کنید.

---

## ۱. خلاصه پروژه و هدف محصول

**PingDesk** یک پلتفرم پشتیبانی زنده چندمستاجره (Multi-Tenant SaaS) است که به صاحبان وب‌سایت‌ها اجازه می‌دهد:
1. فضای کاری (Workspace) و چندین وب‌سایت مجزا بسازند و هر سایت را با دامنه مجاز (`site_domains`) قفل کنند.
2. دپارتمان‌های پشتیبانی (فروش، فنی، مالی، آموزش و...) را بدون خطر حذف تصادفی با چک‌باکس فعال/غیرفعال کنند یا دپارتمان اختصاصی با کارشناس مجزا بسازند.
3. ظاهر و امکانات ویجت چت (رنگ HEX/RGB/HSL، شفافیت Opacity، کنتراست خودکار WCAG، ۵ مدل دکمه لانچر و ۵ سوئیچ ماژولار) را در استودیو تنظیم و منتشر (Publish/Rollback) کنند.
4. با **یک خط اسکریپت سبک زیر ۳ کیلوبایت (`widget.js`)** ویجت ایزوله را روی Next.js، React، HTML یا WordPress نصب کنند.
5. از طریق **صندوق گفتگوی ۳-پنلی لحظه‌ای (Live Inbox)** با یادداشت داخلی تیمی، پاسخ آماده (`/`)، پیش‌نویس ضدتداخل تب، فایل پیوست امن و قفل خوش‌بینانه (`409 Conflict`) به مشتریان پاسخ دهند.

---

## ۲. معماری امنیت، توکن‌ها و احراز هویت

### الف) جریان ورود دو مرحله‌ای (ایمیل + رمز عبور + کد ۶ رقمی Email OTP)
- **بدون Google/GitHub OAuth و بدون شماره تلفن/SMS** (دقیقاً مطابق درخواست شما).
- **مرحله ۱ (`/api/v1/auth/login`)**: رمز عبور با کلاینت موقت غیرپایدار (`createEphemeralAuthClient`) چک می‌شود؛ در این مرحله **هیچ Session کامل کاربری صادر نمی‌شود**. فقط یک Challenge در دیتابیس ساخته و کد ۶ رقمی با `HMAC-SHA256` (با فرمت Length-Prefixed شامل `challengeId` + `email` + `code` و کلید `OTP_HMAC_SECRET`) هش می‌شود. تنها یک کوکی پیش‌احراز هویت `HttpOnly` به نام `pd_otp_challenge` با انقضای ۵ دقیقه روی مرورگر ست می‌شود و کد از طریق **Resend** ایمیل می‌گردد.
- **مرحله ۲ (`/api/v1/auth/verify-otp`)**: تابع اتمیک PostgreSQL به نام `consume_otp_challenge_atomic` کد را بررسی می‌کند (یک‌بارمصرف، انقضای ۵ دقیقه‌ای، حداکثر ۵ تلاش، ضد Replay و Race Condition). **فقط پس از تأیید موفق**، نشست رسمی `@supabase/ssr` ساخته می‌شود و کوکی `pd_otp_challenge` حذف می‌گردد.
- **ارسال مجدد (`/api/v1/auth/resend-otp`)**: کد قبلی را فوراً باطل می‌کند و کد جدید صادر می‌نماید.
- **فراموشی و تغییر رمز (`/forgot-password` -> `/reset-password`)**: پاسخ‌های غیرقابل تشخیص (ضد Account Enumeration) + پس از تغییر رمز، تمام نشست‌های فعال کاربر روی همه دستگاه‌ها به صورت سراسری لغو (`signOut(..., "global")`) می‌شوند.
- **TOTP MFA اختیاری (`/settings/security/mfa`)**: کاملاً تفکیک‌شده از Email OTP و منطبق با استاندارد رسمی Supabase Auth (`AAL1 -> AAL2`).

### ب) ذخیره و ارسال امن توکن‌ها
- **توکن‌های کاربری پنل**: هیچ توکنی در `localStorage` یا `sessionStorage` ذخیره نمی‌شود. مدیریت کوکی‌ها مطابق الگوی رسمی `@supabase/ssr` در `src/proxy.ts` و `src/lib/supabase/server.ts` انجام می‌شود (`Secure` در Production، `SameSite=Lax`، `Path=/`).
- **توکن بازدیدکننده ویجت (`visitor-token.ts`)**: یک توکن تصادفی ۲۵۶ بیتی (`pdv_...`) تولید می‌شود و **تنها هش `SHA-256` آن** در جدول `visitor_sessions` ذخیره می‌گردد. ارتباط زنده ویجت از طریق **Server-Mediated SSE** (`/api/v1/widget/[siteKey]/stream`) انجام می‌شود که سمت سرور فیلتر `is_internal_note = false` را اجبار می‌کند تا مشتری هرگز یادداشت‌های داخلی تیم را نبیند.
- **جداسازی کامل کدهای حساس سرور**: تمام فایل‌های حساس (`env.server.ts`, `admin.ts`, `otp-crypto.ts`, `file-validation.ts`, `logger.ts`, `server-auth.ts`) با `import "server-only"` محافظت شده‌اند تا ورود تصادفی آن‌ها به باندل مرورگر در زمان Build مسدود شود.

### پ) لایه‌های دفاعی پیاده‌سازی‌شده
- **محافظت CSRF (`src/lib/security/csrf.ts`)**: بررسی `Origin`, `Referer`, `Sec-Fetch-Site` و لیست دامنه‌های مجاز برای تمام درخواست‌های تغییردهنده (POST/PUT/PATCH/DELETE).
- **محدودیت نرخ توزیع‌شده (`src/lib/rate-limit/distributed-limiter.ts`)**: بدون `Map` حافظه‌ای در Production؛ استفاده از **Upstash Redis** و در صورت عدم تنظیم، Fallback اتمیک روی **PostgreSQL RPC (`consume_rate_limit_atomic`)**.
- **آپلود امن فایل (`src/lib/security/file-validation.ts` + `/api/v1/uploads`)**: بررسی هم‌زمان Magic Bytes واقعی فایل، پسوند مجاز و Declared MIME؛ مسدودسازی کامل SVG، HTML، XML و فایل‌های اجرایی؛ بررسی UUID در مسیر Storage ضد Path Traversal؛ باکت خصوصی + لینک دانلود کوتاه‌عمر ۶۰ ثانیه‌ای + ارسال رویداد `ATTACHMENT_MALWARE_SCAN` به Outbox.
- **کنتراست و هدرهای امنیتی (`next.config.ts`)**: CSP تفکیک‌شده برای پنل مدیریت، مسیر `/widget/:path*` و فایل `/widget.js` + هدر `Cache-Control: no-store` روی endpointهای حساس.
- **لاگر امن (`src/lib/logging/redact.ts`)**: سانسور خودکار کلیدهای حساس، `Bearer`, `Cookie`, رمزها، آدرس‌های دارای Credential، ساختارهای تودرتو (`Error`, `Headers`, `Map`, `Set`) و ارجاع‌های حلقوی.

---

## ۳. دیتابیس PostgreSQL و Multi-Tenancy (`supabase/migrations/`)

سه فایل Migration استاندارد و بدون دستور مخرب طراحی شده است:
1. `0001_core_multitenancy.sql`: جداول `profiles`, `workspaces`, `workspace_members`, `sites`, `site_members`, `site_domains`, `site_invitations`, `subscription_plans`, `workspace_subscriptions`, `usage_records`, `feature_flags`, `auth_otp_challenges`, `rate_limit_buckets`, `audit_logs`.
2. `0002_inbox_widget_sla_outbox.sql`: جداول `departments`, `department_members`, `widget_configs`, `widget_config_versions`, `visitor_identities`, `visitor_sessions`, `conversations`, `messages`, `message_delivery_logs`, `message_attachments`, `conversation_assignments`, `conversation_events`, `conversation_read_states`, `csat_responses`, `macros`, `saved_views`, `business_hours`, `holidays`, `sla_policies`, `notification_preferences`, `notifications`, `notification_delivery_logs`, `outbox_events`, `background_job_logs`.
3. `0003_atomic_rpcs_and_rls.sql`: توابع اتمیک (`consume_otp_challenge_atomic`, `consume_rate_limit_atomic`, `update_conversation_atomic`, `claim_outbox_events`) + سیاست‌های سخت‌گیرانه RLS برای همه جداول و کانال‌های خصوصی `realtime.messages`.

---

## ۴. طراحی UI/UX، سرعت و فونت فارسی ایران‌سنس (IRANSansX)

- **پالت رنگی Obsidian + Electric Indigo (تیره پیش‌فرض + روشن)** با توکن‌های کامل ۵تایی (`fg/bg/border/hover/focus`) و کنتراست تاییدشده WCAG 2.2 AA.
- **فونت فارسی ایران‌سنس (`IRANSansX`)**: در `src/app/globals.css` قوانین `@font-face` به شکل Self-Hosted و `font-display: swap` با اولویت `IRANSansX` / `IRANSans` تعریف شده است. هیچ درخواست خارجی مسدودشونده به CDN وجود ندارد. برای افزودن فایل‌های تجاری خریداری‌شده‌ی خود، کافیست فایل‌های `.woff2` را طبق راهنمای `public/fonts/README.md` در پوشه `public/fonts/` قرار دهید.
- **دوزبانه واقعی با Logical CSS Properties**: تمام فاصله‌ها و حاشیه‌ها با `ms-*`, `me-*`, `ps-*`, `pe-*`, `border-s`, `border-e`, `inset-is`, `inset-ie` نوشته شده‌اند تا جابه‌جایی بین فارسی (RTL) و انگلیسی (LTR) بی‌نقص باشد.
- **باندل فوق‌العاده سبک و سریع**: از نصب کتابخانه‌های سنگین اضافی (مثل Redux یا کتابخانه‌های سنگین نمودارساز) پرهیز شده؛ نمودارهای آنالیتیکس با SVG سبک و کاملاً دسترس‌پذیر ساخته شده‌اند و اسکریپت `public/widget.js` زیر ۳ کیلوبایت است.
- **کامپوننت‌های اختصاصی بدون `<select>` پیش‌فرض مرورگر**: تمامی منوهای بازشو با `CustomSelect` (پشتیبانی کامل کیبورد، جستجو و تم) پیاده‌سازی شده‌اند.
- **ریسپانسیو واقعی**:
  - **لندینگ**: بدون سایدبار موبایل، بدون لینک‌های پنل در هدر/فوتر، بدون تعرفه، با دموی زنده ثابت و مستقل از تغییرات استودیو.
  - **داشبورد**: سایدبار دسکتاپ با کارت پروفایل + دکمه خروج در پایین، و **منوی چسبان پایین (Sticky Bottom Nav)** با Safe Area در موبایل.
  - **صندوق گفتگو (Inbox)**: دسکتاپ ۳-پنلی با قابلیت تغییر اندازه (Resizable Splitters)، تبلت با Drawer کشویی اطلاعات مشتری، و موبایل با الگوی واقعی Master-Detail.

---

## ۵. نقشه مسیرها (Sitemap)

| بخش | مسیرها |
|---|---|
| عمومی | `/`, `/install` |
| احراز هویت (ایمیل + OTP) | `/login`, `/register`, `/verify-otp`, `/forgot-password`, `/reset-password`, `/invitations/[token]` |
| راه‌اندازی اولیه | `/onboarding`, `/onboarding/workspace` |
| فضای کاری | `/w/[workspaceSlug]`, `/w/[workspaceSlug]/workspaces`, `/w/[workspaceSlug]/sites`, `/w/[workspaceSlug]/notifications`, `/w/[workspaceSlug]/billing`, `/w/[workspaceSlug]/settings` |
| مدیریت سایت | `/w/[workspaceSlug]/s/[siteId]/inbox`, `/w/[workspaceSlug]/s/[siteId]/studio`, `/w/[workspaceSlug]/s/[siteId]/team`, `/w/[workspaceSlug]/s/[siteId]/analytics`, `/w/[workspaceSlug]/s/[siteId]/diagnostics` |
| تنظیمات حساب | `/settings/profile`, `/settings/security/sessions`, `/settings/security/mfa`, `/settings/notifications` |
| ویجت ایزوله | `/widget/[siteKey]` + `/widget.js` |
| صفحات خطا | `/403`, `/404` (`not-found.tsx`), `/500` (`error.tsx`, `global-error.tsx`) |

---

## ۶. مراحل راه‌اندازی زنده با Supabase و Resend

1. یک پروژه رایگان در [Supabase](https://supabase.com) و یک کلید API در [Resend](https://resend.com) بسازید.
2. فایل `.env.example` را به `.env.local` کپی کرده و مقادیر واقعی را پر کنید.
3. سه فایل SQL پوشه `supabase/migrations/` را به ترتیب (`0001` تا `0003`) در SQL Editor پروژه Supabase اجرا کنید.
4. در بخش Storage پروژه Supabase یک باکت **Private** با نام `attachments` بسازید.
5. پروژه را اجرا کنید:
   ```bash
   npm run dev
   ```
6. برای بررسی کیفیت کد، تست‌ها و امنیت در هر زمان اجرا کنید:
   ```bash
   npm run check:all
   ```

---

## ۷. شفافیت فنی: چه چیزهایی تست شده و چه چیزهایی نیازمند اتصال زنده به دیتابیس هستند؟

- **تست و تایید شده روی سیستم فعلی**:
  - TypeScript Strict (`tsc --noEmit`) با تمام فلگ‌های سخت‌گیرانه.
  - ESLint و Prettier (`format:check`).
  - تست‌های Unit و امنیتی (RBAC، جلوگیری از ارتقای دسترسی VIEWER، رمزنگاری HMAC-SHA256 OTP، محافظت CSRF و Open Redirect، اعتبارسنجی Magic Bytes و ضد Path Traversal، سانسور Logger، قوانین دامنه‌های ویجت، توکن بازدیدکننده، Schema ضد Mass Assignment، محاسبات رنگ/WCAG، ادغام پیش‌نویس چندتبی و Backoff صف Outbox).
  - Build کامل Production در Next.js 16 و اسکن عدم نشت متغیرهای سرور در باندل Client.
  - ممیزی آسیب‌پذیری پکیج‌ها (`npm audit`).
- **نیازمند اتصال `.env.local` واقعی برای تست End-to-End زنده**:
  - اجرای واقعی Migrationها و تست RLS میان دو Tenant روی دیتابیس Supabase زنده.
  - ارسال واقعی ایمیل OTP از طریق Resend و تأیید چرخه ورود با ایمیل واقعی.
  - آپلود واقعی فایل در Supabase Storage و اجرای Cron روی `/api/v1/worker/outbox`.
