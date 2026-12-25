"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, CheckCircle2, Code2, Copy, Globe, ShieldCheck, Terminal } from "lucide-react";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge, Card } from "@/components/ui/DataDisplay";
import { Input, SegmentedControl } from "@/components/ui/FormControls";

type FrameworkTab = "nextjs" | "react" | "html" | "wordpress";

export default function InstallGuidePage() {
  const { pushToast } = useApp();
  const [tab, setTab] = useState<FrameworkTab>("nextjs");
  const [siteKey, setSiteKey] = useState("pk_live_demo_site_01");
  const [copied, setCopied] = useState(false);

  const snippets: Record<
    FrameworkTab,
    { readonly file: string; readonly code: string; readonly note: string }
  > = {
    nextjs: {
      file: "src/app/layout.tsx",
      note: "از کامپوننت رسمی next/script با استراتژی afterInteractive استفاده کنید تا هیچ تأثیری روی LCP صفحه نگذارد.",
      code: `import Script from "next/script";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        {children}
        <Script
          src="https://your-pingdesk-domain.com/widget.js"
          data-site="${siteKey}"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}`,
    },
    react: {
      file: "index.html (Vite / React)",
      note: "اسکریپت را پیش از بسته شدن تگ </body> قرار دهید. ویجت در iframe ایزوله رندر می‌شود و با CSS پروژه تداخل ندارد.",
      code: `<script
  src="https://your-pingdesk-domain.com/widget.js"
  data-site="${siteKey}"
  async
></script>`,
    },
    html: {
      file: "index.html",
      note: "مناسب برای هر وب‌سایت استاتیک یا سرور-محور (PHP, Laravel, Django, Go).",
      code: `<!-- PingDesk Live Support Widget (< 3KB, Async Isolated) -->
<script
  src="https://your-pingdesk-domain.com/widget.js"
  data-site="${siteKey}"
  async
></script>`,
    },
    wordpress: {
      file: "functions.php (Child Theme)",
      note: "کد زیر را در فایل functions.php قالب فرزند یا افزونه WPCode قرار دهید.",
      code: `<?php
add_action('wp_footer', function () {
  echo '<script src="https://your-pingdesk-domain.com/widget.js" data-site="${siteKey}" async></script>';
});`,
    },
  };

  const activeSnippet = snippets[tab];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeSnippet.code);
      setCopied(true);
      pushToast({ title: "کد نصب در کلیپ‌بورد کپی شد", variant: "success" });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast({ title: "کپی خودکار توسط مرورگر مسدود شد", variant: "warning" });
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <PublicHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <div className="mb-10">
          <Badge tone="primary" dot>
            <Code2 className="h-3.5 w-3.5" />
            راهنمای جامع نصب ویجت
          </Badge>
          <h1 className="mt-4 text-3xl font-extrabold text-[var(--text-primary)] sm:text-4xl">
            نصب PingDesk در کمتر از ۲ دقیقه
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            ویجت PingDesk تنها با یک تگ اسکریپت سبک و غیرمسدودکننده (Async) نصب می‌شود، درون{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-xs">iframe</code>{" "}
            ایزوله اجرا می‌گردد و تنها روی دامنه‌های مجاز ثبت‌شده در پنل شما بارگذاری می‌شود.
          </p>
        </div>

        <Card elevated className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="w-full sm:max-w-xs">
              <Input
                label="کلید عمومی سایت (Site Key)"
                dir="ltr"
                value={siteKey}
                onChange={(e) => setSiteKey(e.target.value)}
                placeholder="pk_live_..."
                className="font-mono text-xs"
              />
            </div>

            <SegmentedControl
              value={tab}
              onChange={setTab}
              options={[
                { value: "nextjs", label: "Next.js" },
                { value: "react", label: "React" },
                { value: "html", label: "HTML" },
                { value: "wordpress", label: "WordPress" },
              ]}
            />
          </div>

          <div className="mt-5 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[#0A0D14]">
            <div className="flex items-center justify-between border-b border-[#1E2538] px-4 py-2.5">
              <span className="flex items-center gap-2 font-mono text-xs text-[#94A3B8]">
                <Terminal className="h-3.5 w-3.5 text-[#818CF8]" />
                {activeSnippet.file}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleCopy}
                leftIcon={
                  copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />
                }
              >
                {copied ? "کپی شد" : "کپی کد"}
              </Button>
            </div>
            <pre
              dir="ltr"
              className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[#E2E8F0]"
            >
              <code>{activeSnippet.code}</code>
            </pre>
          </div>

          <p className="mt-3 text-xs text-[var(--text-muted)]">{activeSnippet.note}</p>
        </Card>

        {/* Security & Verification Checklist */}
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: "۱. ثبت دامنه مجاز (Allowed Domain)",
              desc: "در بخش مدیریت سایت‌ها، دامنه دقیق سایت خود را ثبت کنید تا هیچ دامنه متفرقه‌ای امکان بارگذاری ویجت شما را نداشته باشد.",
            },
            {
              icon: Globe,
              title: "۲. بدون تداخل CSS و Cookie شخص ثالث",
              desc: "نشست بازدیدکننده با Bearer Token امن مدیریت می‌شود و استایل‌های ویجت کاملاً ایزوله از سایت میزبان هستند.",
            },
            {
              icon: CheckCircle2,
              title: "۳. تست زنده پیش از انتشار",
              desc: "می‌توانید ویجت را همین الآن به صورت مستقل در مسیر /widget/pk_live_demo_site_01 مشاهده و تست کنید.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="p-5">
                <Icon className="mb-3 h-5 w-5 text-[var(--primary-soft-fg)]" />
                <h2 className="text-sm font-bold text-[var(--text-primary)]">{item.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  {item.desc}
                </p>
              </Card>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              هنوز کلید سایت اختصاصی خود را نساخته‌اید؟
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              حساب خود را بسازید تا کلید `pk_live_...` و پنل مدیریت زنده در اختیارتان قرار گیرد.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link href="/widget/pk_live_demo_site_01">
              <Button variant="secondary" size="sm">
                مشاهده پیش‌نمایش ایزوله ویجت
              </Button>
            </Link>
            <Link href="/register">
              <Button variant="primary" size="sm">
                ایجاد حساب کاربری
              </Button>
            </Link>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
