"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Code2,
  Copy,
  FileCode2,
  Globe,
  Info,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge, Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Input } from "@/components/ui/FormControls";
import type { InstallIsrData } from "@/lib/data/server-loaders";

type FrameworkTab =
  "nextjs" | "react" | "html" | "vue" | "wordpress" | "laravel" | "django" | "shopify";

type InstallSectionId = "install-code" | "install-security" | "install-launch";

interface FrameworkMeta {
  readonly id: FrameworkTab;
  readonly name: string;
  readonly stackBadge: string;
  readonly langBadge: string;
  readonly file: string;
  readonly noteFa: string;
  readonly noteEn: string;
  readonly buildCode: (host: string, siteKey: string) => string;
}

const FRAMEWORKS: readonly FrameworkMeta[] = [
  {
    id: "nextjs",
    name: "Next.js",
    stackBadge: "App Router",
    langBadge: "TSX",
    file: "src/app/layout.tsx",
    noteFa:
      "از کامپوننت رسمی next/script با استراتژی afterInteractive استفاده کنید تا هیچ تأثیری روی LCP صفحه نگذارد.",
    noteEn:
      "Use the official next/script component with strategy='afterInteractive' to protect LCP and Core Web Vitals.",
    buildCode: (host, siteKey) => `import Script from "next/script";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        {children}
        <Script
          src="${host}/widget.js"
          data-site="${siteKey}"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}`,
  },
  {
    id: "react",
    name: "React",
    stackBadge: "Vite / SPA",
    langBadge: "TSX",
    file: "src/components/PingDeskWidget.tsx",
    noteFa:
      "در اپلیکیشن‌های SPA (Vite یا CRA) می‌توانید اسکریپت را داخل یک کامپوننت سبک با پاک‌سازی خودکار در unmount بارگذاری کنید.",
    noteEn:
      "For React SPAs (Vite / CRA), mount a lightweight loader hook with automatic cleanup so it never duplicates on navigation.",
    buildCode: (host, siteKey) => `import { useEffect } from "react";

export function PingDeskWidget() {
  useEffect(() => {
    const id = "pingdesk-widget-loader";
    if (document.getElementById(id)) return;

    const script = document.createElement("script");
    script.id = id;
    script.src = "${host}/widget.js";
    script.dataset.site = "${siteKey}";
    script.async = true;
    document.body.appendChild(script);

    return () => {
      script.remove();
    };
  }, []);

  return null;
}`,
  },
  {
    id: "html",
    name: "HTML",
    stackBadge: "Static / JS",
    langBadge: "HTML",
    file: "index.html",
    noteFa:
      "اسکریپت زیر ۳ کیلوبایت را پیش از بسته شدن تگ </body> قرار دهید. ویجت در iframe ایزوله رندر می‌شود و هیچ تداخلی با CSS سایت ندارد.",
    noteEn:
      "Place this sub-3KB async script right before the closing </body> tag. The widget renders inside an isolated iframe with zero CSS bleed.",
    buildCode: (host, siteKey) => `<!-- PingDesk Live Support Widget (< 3KB, Async Isolated) -->
<script
  src="${host}/widget.js"
  data-site="${siteKey}"
  async
></script>`,
  },
  {
    id: "vue",
    name: "Vue / Nuxt",
    stackBadge: "Nuxt 3 / Vue 3",
    langBadge: "TS",
    file: "nuxt.config.ts",
    noteFa:
      "در Nuxt 3 از پیکربندی app.head.script (یا composable useHead) استفاده کنید تا اسکریپت به صورت Async و بدون مسدود کردن رندر لود شود.",
    noteEn:
      "In Nuxt 3, register the loader inside app.head.script (or via useHead) for non-blocking async execution.",
    buildCode: (host, siteKey) => `export default defineNuxtConfig({
  app: {
    head: {
      script: [
        {
          src: "${host}/widget.js",
          "data-site": "${siteKey}",
          async: true,
          tagPosition: "bodyClose",
        },
      ],
    },
  },
});`,
  },
  {
    id: "wordpress",
    name: "WordPress",
    stackBadge: "Theme / WPCode",
    langBadge: "PHP",
    file: "functions.php (Child Theme)",
    noteFa:
      "کد زیر را در فایل functions.php قالب فرزند یا در افزونه WPCode قرار دهید؛ استفاده از esc_attr امنیت خروجی را تضمین می‌کند.",
    noteEn:
      "Add this snippet to your child theme's functions.php or WPCode plugin. esc_attr ensures safe attribute escaping.",
    buildCode: (host, siteKey) => `<?php
add_action('wp_footer', function () {
  $src  = esc_url('${host}/widget.js');
  $site = esc_attr('${siteKey}');
  echo "<script src=\\"{$src}\\" data-site=\\"{$site}\\" async></script>\\n";
});`,
  },
  {
    id: "laravel",
    name: "Laravel",
    stackBadge: "Blade Layout",
    langBadge: "Blade",
    file: "resources/views/layouts/app.blade.php",
    noteFa:
      "کلید سایت را در فایل .env با نام PINGDESK_SITE_KEY ذخیره کنید و در قالب اصلی Blade پیش از </body> قرار دهید.",
    noteEn:
      "Store your site key in .env as PINGDESK_SITE_KEY and render the async script once in your master Blade layout.",
    buildCode: (host, siteKey) => `{{-- PingDesk Live Support Widget --}}
@once
  <script
    src="${host}/widget.js"
    data-site="{{ config('services.pingdesk.site_key', '${siteKey}') }}"
    async
  ></script>
@endonce`,
  },
  {
    id: "django",
    name: "Django",
    stackBadge: "Python Template",
    langBadge: "Django",
    file: "templates/base.html",
    noteFa:
      "در قالب پایه Django (base.html) این بلوک را قبل از بسته شدن تگ </body> قرار دهید تا در تمامی صفحات فعال باشد.",
    noteEn:
      "Add this block inside your root templates/base.html right before </body> so every inherited view loads the widget asynchronously.",
    buildCode: (host, siteKey) => `{% block extra_scripts %}
  <script
    src="${host}/widget.js"
    data-site="{{ PINGDESK_SITE_KEY|default:'${siteKey}' }}"
    async
  ></script>
{% endblock %}`,
  },
  {
    id: "shopify",
    name: "Shopify / GTM",
    stackBadge: "Liquid / Tag Mgr",
    langBadge: "Liquid",
    file: "layout/theme.liquid",
    noteFa:
      "در Shopify داخل فایل layout/theme.liquid پیش از </body> یا به صورت Custom HTML Tag در Google Tag Manager قرار دهید.",
    noteEn:
      "Paste inside Shopify's layout/theme.liquid before </body>, or deploy as a Custom HTML tag in Google Tag Manager.",
    buildCode: (host, siteKey) => `{% comment %} PingDesk Isolated Support Widget {% endcomment %}
<script
  src="${host}/widget.js"
  data-site="${siteKey}"
  async
></script>`,
  },
];

export function InstallGuideClient({ serverData }: { readonly serverData: InstallIsrData }) {
  const { locale, pushToast } = useApp();
  const isFa = locale === "fa";

  const [tab, setTab] = useState<FrameworkTab>("nextjs");
  const [siteKey, setSiteKey] = useState(serverData.defaultSiteKey);
  const [hostUrl, setHostUrl] = useState(serverData.defaultHostUrl);
  const [copied, setCopied] = useState(false);
  const [activeSection, setActiveSection] = useState<InstallSectionId>("install-code");

  const sanitizedHost = hostUrl.trim().replace(/\/+$/, "") || serverData.defaultHostUrl;
  const sanitizedSiteKey = siteKey.trim() || serverData.defaultSiteKey;

  const activeFramework = useMemo(
    () => FRAMEWORKS.find((fw) => fw.id === tab) ?? FRAMEWORKS[0]!,
    [tab],
  );

  const generatedCode = useMemo(
    () => activeFramework.buildCode(sanitizedHost, sanitizedSiteKey),
    [activeFramework, sanitizedHost, sanitizedSiteKey],
  );

  const codeLines = useMemo(() => generatedCode.split("\n"), [generatedCode]);

  useEffect(() => {
    let rafId = 0;

    const syncSection = () => {
      const y = window.scrollY + 190;
      const launchEl = document.getElementById("install-launch");
      const securityEl = document.getElementById("install-security");
      if (launchEl && y >= launchEl.offsetTop) {
        setActiveSection("install-launch");
      } else if (securityEl && y >= securityEl.offsetTop) {
        setActiveSection("install-security");
      } else {
        setActiveSection("install-code");
      }
    };

    const onScroll = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncSection();
      });
    };

    syncSection();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(generatedCode);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = generatedCode;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        textarea.remove();
      }
      setCopied(true);
      pushToast({
        title: isFa
          ? `کد نصب ${activeFramework.name} کپی شد`
          : `${activeFramework.name} snippet copied`,
        variant: "success",
      });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast({
        title: isFa ? "کپی خودکار توسط مرورگر مسدود شد" : "Clipboard access blocked by browser",
        variant: "warning",
      });
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const isNext = isFa ? e.key === "ArrowLeft" : e.key === "ArrowRight";
    const isPrev = isFa ? e.key === "ArrowRight" : e.key === "ArrowLeft";
    if (!isNext && !isPrev) return;
    e.preventDefault();
    const nextIndex = isNext
      ? (index + 1) % FRAMEWORKS.length
      : (index - 1 + FRAMEWORKS.length) % FRAMEWORKS.length;
    const nextFw = FRAMEWORKS[nextIndex];
    if (nextFw) setTab(nextFw.id);
  };

  const jumpToSection = (id: InstallSectionId) => {
    const el = document.getElementById(id);
    if (!el) return;
    setActiveSection(id);
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const sectionSteps: readonly {
    readonly id: InstallSectionId;
    readonly num: string;
    readonly label: string;
  }[] = [
    {
      id: "install-code",
      num: isFa ? "۰۱" : "01",
      label: isFa ? "انتخاب فریم‌ورک و کد نصب" : "Choose Framework & Snippet",
    },
    {
      id: "install-security",
      num: isFa ? "۰۲" : "02",
      label: isFa ? "تنظیم دامنه و امنیت" : "Domain & Security Checklist",
    },
    {
      id: "install-launch",
      num: isFa ? "۰۳" : "03",
      label: isFa ? "تست زنده و شروع کار" : "Live Preview & Launch",
    },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <PublicHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {/* Location Breadcrumb + Page Context */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Breadcrumb
            items={[
              { label: isFa ? "صفحه اصلی" : "Home", href: "/" },
              { label: isFa ? "راهنمای نصب ویجت" : "Widget Installation Guide" },
            ]}
          />
          <Badge tone="info" dot>
            <FileCode2 className="h-3 w-3" />
            {isFa
              ? `${serverData.supportedFrameworksCount} پلتفرم و زبان پشتیبانی‌شده`
              : `${serverData.supportedFrameworksCount} Supported Stacks & Languages`}
          </Badge>
        </div>

        {/* Hero Heading */}
        <div className="mb-8">
          <Badge tone="primary" dot>
            <Code2 className="h-3.5 w-3.5" />
            {isFa ? "راهنمای جامع نصب ویجت" : "Complete Widget Installation Guide"}
          </Badge>
          <h1 className="mt-4 text-3xl font-extrabold text-[var(--text-primary)] sm:text-4xl">
            {isFa ? "نصب PingDesk در کمتر از ۲ دقیقه" : "Install PingDesk in under 2 minutes"}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            {isFa ? (
              <>
                ویجت PingDesk تنها با یک تگ اسکریپت سبک و غیرمسدودکننده (Async) نصب می‌شود، درون{" "}
                <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-xs">iframe</code>{" "}
                ایزوله اجرا می‌گردد و تنها روی دامنه‌های مجاز ثبت‌شده در پنل شما بارگذاری می‌شود.
              </>
            ) : (
              <>
                PingDesk loads via a single non-blocking async script under 3KB, renders inside an
                isolated{" "}
                <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-xs">iframe</code>,
                and strictly enforces your allowed domains.
              </>
            )}
          </p>
        </div>

        {/* In-Page Step Context Bar */}
        <div
          aria-label={isFa ? "مراحل راهنمای نصب" : "Installation guide steps"}
          className="mb-8 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]/80 p-2"
        >
          {sectionSteps.map((step) => {
            const active = activeSection === step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => jumpToSection(step.id)}
                aria-current={active ? "location" : undefined}
                className={[
                  "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium transition-all",
                  active
                    ? "bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)] ring-1 ring-[var(--primary-soft-border)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                ].join(" ")}
              >
                <span
                  className={[
                    "inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1 font-mono text-[10px] font-bold",
                    active
                      ? "bg-[var(--primary-bg)] text-white"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]",
                  ].join(" ")}
                >
                  {step.num}
                </span>
                <span>{step.label}</span>
              </button>
            );
          })}
        </div>

        {/* Section 1: Interactive Multi-Framework Code Generator */}
        <section id="install-code" className="scroll-mt-24">
          <Card elevated className="p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] pb-4">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {isFa
                    ? "۱. فریم‌ورک یا زبان پروژه خود را انتخاب کنید"
                    : "1. Pick your framework or language"}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {isFa
                    ? "با تغییر کلید سایت یا دامنه میزبان، کد همه زبان‌ها به صورت زنده به‌روزرسانی می‌شود."
                    : "Editing the Site Key or Host URL live-updates every language snippet immediately."}
                </p>
              </div>
              {siteKey !== serverData.defaultSiteKey || hostUrl !== serverData.defaultHostUrl ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSiteKey(serverData.defaultSiteKey);
                    setHostUrl(serverData.defaultHostUrl);
                  }}
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                >
                  {isFa ? "بازنشانی مقادیر نمونه" : "Reset defaults"}
                </Button>
              ) : null}
            </div>

            {/* Framework Selector Grid (8 Languages / Platforms) */}
            <div
              role="tablist"
              aria-label={isFa ? "انتخاب زبان یا فریم‌ورک" : "Select language or framework"}
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {FRAMEWORKS.map((fw, idx) => {
                const active = fw.id === tab;
                return (
                  <button
                    key={fw.id}
                    type="button"
                    role="tab"
                    id={`tab-${fw.id}`}
                    aria-selected={active}
                    aria-controls={`panel-${fw.id}`}
                    onClick={() => {
                      setTab(fw.id);
                      setCopied(false);
                    }}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className={[
                      "group relative flex cursor-pointer flex-col items-start gap-1 rounded-xl border px-3.5 py-2.5 text-start transition-all duration-150",
                      active
                        ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--primary-border)]/45"
                        : "border-[var(--border-default)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]",
                    ].join(" ")}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold sm:text-[13px]">
                        <span
                          aria-hidden="true"
                          className={[
                            "h-2 w-2 rounded-full transition-all",
                            active
                              ? "bg-[var(--primary-border)] shadow-[0_0_8px_var(--primary-border)]"
                              : "bg-[var(--border-strong)] group-hover:bg-[var(--text-muted)]",
                          ].join(" ")}
                        />
                        {fw.name}
                      </span>
                      <span
                        className={[
                          "rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold",
                          active
                            ? "bg-[var(--primary-bg)] text-white"
                            : "bg-[var(--bg-surface)] text-[var(--text-muted)]",
                        ].join(" ")}
                      >
                        {fw.langBadge}
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]">{fw.stackBadge}</span>
                  </button>
                );
              })}
            </div>

            {/* Live Config Inputs */}
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Input
                label={isFa ? "کلید عمومی سایت (Site Key)" : "Public Site Key"}
                dir="ltr"
                value={siteKey}
                onChange={(e) => setSiteKey(e.target.value)}
                placeholder="pk_live_..."
                className="font-mono text-xs"
              />
              <Input
                label={isFa ? "نشانی دامنه PingDesk (Host URL)" : "PingDesk Host URL"}
                dir="ltr"
                value={hostUrl}
                onChange={(e) => setHostUrl(e.target.value)}
                placeholder="https://your-pingdesk-domain.com"
                className="font-mono text-xs"
              />
            </div>

            {/* Code Output Window */}
            <div
              role="tabpanel"
              id={`panel-${activeFramework.id}`}
              aria-labelledby={`tab-${activeFramework.id}`}
              className="mt-5 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[#0A0D14]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2538] bg-[#0F1420] px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F46E5]/20 px-2 py-0.5 text-[11px] font-semibold text-[#C7D2FE] ring-1 ring-[#6366F1]/40">
                    <Sparkles className="h-3 w-3" />
                    {activeFramework.name}
                  </span>
                  <span className="flex items-center gap-1.5 font-mono text-xs text-[#94A3B8]">
                    <Terminal className="h-3.5 w-3.5 text-[#818CF8]" />
                    <span dir="ltr">{activeFramework.file}</span>
                  </span>
                </div>

                <Button
                  variant={copied ? "primary" : "secondary"}
                  size="sm"
                  onClick={handleCopy}
                  leftIcon={
                    copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />
                  }
                >
                  {copied ? (isFa ? "کپی شد" : "Copied") : isFa ? "کپی کد" : "Copy Code"}
                </Button>
              </div>

              <div
                dir="ltr"
                className="overflow-x-auto p-4 font-mono text-xs leading-6 text-[#E2E8F0]"
              >
                <table className="w-full border-collapse">
                  <tbody>
                    {codeLines.map((line, i) => (
                      <tr key={i} className="hover:bg-white/[0.03]">
                        <td className="w-9 pe-4 text-end text-[11px] text-[#475569] select-none">
                          {i + 1}
                        </td>
                        <td className="whitespace-pre">{line || " "}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Framework-Specific Implementation Tip */}
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] px-3.5 py-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--info-fg)]" />
              <p>{isFa ? activeFramework.noteFa : activeFramework.noteEn}</p>
            </div>
          </Card>
        </section>

        {/* Section 2: Security & Verification Checklist */}
        <section id="install-security" className="mt-10 scroll-mt-24">
          <div className="mb-4 flex items-center gap-2">
            <Badge tone="success" dot>
              <ShieldCheck className="h-3 w-3" />
              {isFa ? "۰۲ • چک‌لیست امنیت و دامنه" : "02 • Security & Domain Checklist"}
            </Badge>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: isFa ? "۱. ثبت دامنه مجاز (Allowed Domain)" : "1. Register Allowed Domains",
                desc: isFa
                  ? "در بخش مدیریت سایت‌ها، دامنه دقیق سایت خود را ثبت کنید تا هیچ دامنه متفرقه‌ای امکان بارگذاری ویجت شما را نداشته باشد."
                  : "Whitelist your exact production and staging domains in Site Management so unauthorized hosts cannot embed your widget.",
              },
              {
                icon: Globe,
                title: isFa
                  ? "۲. بدون تداخل CSS و Cookie شخص ثالث"
                  : "2. Zero CSS Bleed or 3rd-Party Cookies",
                desc: isFa
                  ? "نشست بازدیدکننده با Bearer Token امن مدیریت می‌شود و استایل‌های ویجت کاملاً ایزوله از سایت میزبان هستند."
                  : "Visitor sessions use hashed bearer tokens and the isolated iframe protects both your site styles and widget UI.",
              },
              {
                icon: CheckCircle2,
                title: isFa ? "۳. تست زنده پیش از انتشار" : "3. Verify Live Before Deploying",
                desc: isFa
                  ? "می‌توانید ویجت را همین الآن به صورت مستقل در مسیر /widget/pk_live_demo_site_01 مشاهده و تست کنید."
                  : "Inspect and test the isolated widget directly at /widget/pk_live_demo_site_01 before publishing to production.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="p-5">
                  <Icon className="mb-3 h-5 w-5 text-[var(--primary-soft-fg)]" />
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                    {item.desc}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Section 3: Live Preview & Account CTA */}
        <section id="install-launch" className="mt-10 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                {isFa
                  ? "هنوز کلید سایت اختصاصی خود را نساخته‌اید؟"
                  : "Need your own dedicated Site Key?"}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {isFa ? (
                  <>
                    حساب خود را بسازید تا کلید{" "}
                    <code
                      dir="ltr"
                      className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--primary-soft-fg)]"
                    >
                      pk_live_...
                    </code>{" "}
                    و پنل مدیریت زنده در اختیارتان قرار گیرد.
                  </>
                ) : (
                  <>
                    Create your workspace to generate a dedicated{" "}
                    <code
                      dir="ltr"
                      className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--primary-soft-fg)]"
                    >
                      pk_live_...
                    </code>{" "}
                    key and access the live support inbox.
                  </>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link href={`/widget/${encodeURIComponent(sanitizedSiteKey)}`}>
                <Button variant="secondary" size="sm">
                  {isFa ? "مشاهده پیش‌نمایش ایزوله ویجت" : "Open Isolated Widget Preview"}
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="primary" size="sm">
                  {isFa ? "ایجاد حساب کاربری" : "Create Account"}
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
