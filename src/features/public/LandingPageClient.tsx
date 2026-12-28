"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Code2,
  Layers,
  Lock,
  MessageSquare,
  Minimize2,
  Palette,
  Rocket,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Workflow,
  Zap,
} from "lucide-react";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { useApp } from "@/components/providers/AppProviders";
import { Badge } from "@/components/ui/DataDisplay";
import { Button } from "@/components/ui/Button";
import type { LandingIsrData } from "@/lib/data/server-loaders";

/**
 * Static, Self-Contained Landing Hero Showcase Widget.
 * Guaranteed independent from any user's Studio customization.
 * Features isolated per-department conversations, instant preview replies,
 * crisp RTL/LTR typography, and working minimize/reopen launcher toggle.
 */
interface DemoChatItem {
  readonly id: string;
  readonly from: "agent" | "visitor";
  readonly text: string;
  readonly time: string;
}

type LandingDeptKey = "sales" | "technical" | "billing";

function StaticLandingWidgetShowcase() {
  const { locale, t } = useApp();
  const isFa = locale === "fa";

  const [selectedDeptKey, setSelectedDeptKey] = useState<LandingDeptKey>("sales");
  const [inputVal, setInputVal] = useState("");
  const [minimized, setMinimized] = useState(false);
  const [typingDept, setTypingDept] = useState<LandingDeptKey | null>(null);
  const [customByDept, setCustomByDept] = useState<
    Readonly<Record<LandingDeptKey, readonly DemoChatItem[]>>
  >({
    sales: [],
    technical: [],
    billing: [],
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const replyTimerRef = useRef<number | null>(null);

  const depts: readonly {
    readonly key: LandingDeptKey;
    readonly emoji: string;
    readonly label: string;
    readonly specialist: string;
    readonly seed: readonly DemoChatItem[];
    readonly autoReply: string;
  }[] = [
    {
      key: "sales",
      emoji: "💼",
      label: t("فروش و مشاوره خرید", "Sales & Pre-Purchase"),
      specialist: t("کارشناس فروش آنلاین", "Sales Specialist Online"),
      seed: [
        {
          id: "sales-1",
          from: "agent",
          text: t(
            "سلام 👋 به بخش فروش PingDesk خوش آمدید. درباره امکانات، نصب چندسایته یا تیم‌ها سوالی دارید؟",
            "Hi 👋 Welcome to PingDesk Sales. Have questions about multi-site support or team roles?",
          ),
          time: isFa ? "۱۴:۰۵" : "14:05",
        },
        {
          id: "sales-2",
          from: "visitor",
          text: t(
            "سلام! میشه برای هر وب‌سایت رنگ و دپارتمان‌های جداگانه تنظیم کرد؟",
            "Hi! Can each website have its own brand colors and departments?",
          ),
          time: isFa ? "۱۴:۰۶" : "14:06",
        },
        {
          id: "sales-3",
          from: "agent",
          text: t(
            "بله! هر سایت کلید اختصاصی، دامنه‌های مجاز، استودیو رنگ و دپارتمان‌های کاملاً مجزای خودش را دارد.",
            "Yes! Every site has its own Site Key, allowed domains, Color Studio, and isolated departments.",
          ),
          time: isFa ? "۱۴:۰۶" : "14:06",
        },
      ],
      autoReply: t(
        "عالی! پیام شما فقط در گفتگوی بخش «فروش» ثبت شد. همین الان می‌توانید رایگان فضای کاری خود را بسازید.",
        "Got it! Your message stayed isolated in Sales. You can launch your free workspace right now.",
      ),
    },
    {
      key: "technical",
      emoji: "🛠️",
      label: t("پشتیبانی فنی", "Technical Support"),
      specialist: t("مهندس پشتیبانی آنلاین", "Support Engineer Online"),
      seed: [
        {
          id: "tech-1",
          from: "agent",
          text: t(
            "سلام 🛠️ بخش پشتیبانی فنی در خدمت شماست. نصب ویجت روی Next.js، React یا WordPress زیر ۲ دقیقه زمان می‌برد.",
            "Hi 🛠️ Technical Support here. Installing the widget in Next.js, React, or WordPress takes under 2 minutes.",
          ),
          time: isFa ? "۱۴:۱۰" : "14:10",
        },
        {
          id: "tech-2",
          from: "visitor",
          text: t(
            "آیا استایل‌های ویجت با CSS سایت ما تداخل پیدا می‌کنه؟",
            "Will the widget styles conflict with our site CSS?",
          ),
          time: isFa ? "۱۴:۱۱" : "14:11",
        },
        {
          id: "tech-3",
          from: "agent",
          text: t(
            "خیر، ویجت کاملاً داخل iframe ایزوله با هدر امنیتی CSP و اسکریپت زیر ۳ کیلوبایت اجرا می‌شود.",
            "Never — it renders inside a fully isolated iframe with strict CSP and a sub-3KB async loader.",
          ),
          time: isFa ? "۱۴:۱۱" : "14:11",
        },
      ],
      autoReply: t(
        "پیام فنی شما فقط در بخش «پشتیبانی فنی» ثبت شد. برای دیدن کد دقیق فریم‌ورک خود صفحه راهنمای نصب را ببینید.",
        "Your technical note stayed isolated in Tech Support. Check the Install Guide for your exact stack snippet.",
      ),
    },
    {
      key: "billing",
      emoji: "💳",
      label: t("امور مالی", "Billing"),
      specialist: t("کارشناس مالی آنلاین", "Billing Specialist Online"),
      seed: [
        {
          id: "bill-1",
          from: "agent",
          text: t(
            "سلام 💳 بخش امور مالی و فاکتور در خدمت شماست. چطور می‌تونیم راهنماییتون کنیم؟",
            "Hi 💳 Welcome to Billing & Invoices. How can we assist you today?",
          ),
          time: isFa ? "۱۴:۱۵" : "14:15",
        },
      ],
      autoReply: t(
        "پیام شما در بخش «امور مالی» ثبت شد و هیچ تداخلی با گفتگوهای فروش یا فنی ندارد.",
        "Message logged in Billing — completely separated from Sales and Technical threads.",
      ),
    },
  ];

  const activeDept = depts.find((d) => d.key === selectedDeptKey) ?? depts[0]!;
  const allMessages: readonly DemoChatItem[] = [
    ...activeDept.seed,
    ...customByDept[selectedDeptKey],
  ];

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [selectedDeptKey, allMessages.length, typingDept]);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }
    };
  }, []);

  const sendDemo = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputVal.trim();
    if (!trimmed) return;

    const targetDeptKey = selectedDeptKey;
    const replyText = activeDept.autoReply;
    const nowLabel = t("الآن", "Now");

    setCustomByDept((prev) => ({
      ...prev,
      [targetDeptKey]: [
        ...prev[targetDeptKey],
        { id: `v-${Date.now()}`, from: "visitor", text: trimmed, time: nowLabel },
      ],
    }));
    setInputVal("");
    setTypingDept(targetDeptKey);

    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
    }
    replyTimerRef.current = window.setTimeout(() => {
      setTypingDept((curr) => (curr === targetDeptKey ? null : curr));
      setCustomByDept((prev) => ({
        ...prev,
        [targetDeptKey]: [
          ...prev[targetDeptKey],
          {
            id: `a-${Date.now()}`,
            from: "agent",
            text: replyText,
            time: nowLabel,
          },
        ],
      }));
    }, 550);
  };

  if (minimized) {
    return (
      <div className="mx-auto flex min-h-[420px] w-full max-w-[400px] flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/70 p-8 text-center backdrop-blur-sm">
        <p className="text-xs font-medium text-[var(--text-muted)]">
          {t(
            "ویجت دمو بسته شد — روی دکمه شناور کلیک کنید:",
            "Demo widget minimized — click the launcher:",
          )}
        </p>
        <button
          type="button"
          onClick={() => setMinimized(false)}
          style={{ boxShadow: "var(--shadow-glow)" }}
          className="inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-gradient-to-l from-[#4F46E5] to-[#6366F1] px-5 py-3 text-xs font-bold text-white transition-transform hover:scale-105"
        >
          <MessageSquare className="h-4 w-4" />
          <span>{t("باز کردن گفتگوی زنده PingDesk", "Open PingDesk Live Chat")}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      style={{ boxShadow: "var(--shadow-floating)" }}
      className="relative mx-auto w-full max-w-[404px] overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-[#11141C] font-sans text-[#F3F4F6] ring-1 ring-white/5"
    >
      {/* Fixed Brand Indigo Header */}
      <div className="bg-gradient-to-l from-[#4F46E5] via-[#5750F1] to-[#6366F1] p-4 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20 backdrop-blur-xs">
              <MessageSquare className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-snug">
                {t("پشتیبانی آنلاین PingDesk", "PingDesk Live Support")}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-indigo-100">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
                </span>
                <span>{activeDept.specialist}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide">
              {t("دمو زنده", "LIVE DEMO")}
            </span>
            <button
              type="button"
              aria-label={t("بستن پنجره دمو", "Minimize demo widget")}
              onClick={() => setMinimized(true)}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-black/15 text-white transition-colors hover:bg-black/30"
            >
              <Minimize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Isolated Department Tabs */}
        <div className="mt-3.5 flex flex-wrap gap-1.5" role="tablist">
          {depts.map((dept) => {
            const active = selectedDeptKey === dept.key;
            const userMsgCount = customByDept[dept.key].filter((m) => m.from === "visitor").length;
            return (
              <button
                key={dept.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedDeptKey(dept.key)}
                className={[
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all",
                  active
                    ? "bg-white text-[#312E81] shadow-xs"
                    : "bg-white/15 text-white hover:bg-white/25",
                ].join(" ")}
              >
                <span>{dept.emoji}</span>
                <span>{dept.label}</span>
                {userMsgCount > 0 ? (
                  <span
                    className={[
                      "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold",
                      active ? "bg-[#4F46E5] text-white" : "bg-black/25 text-white",
                    ].join(" ")}
                  >
                    {userMsgCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Isolated Per-Department Chat Messages */}
      <div
        ref={scrollRef}
        className="flex h-[268px] flex-col gap-2.5 overflow-y-auto bg-[#0F131C] p-4"
      >
        <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#202636] bg-[#171B26] px-2.5 py-0.5 text-[10px] text-[#94A3B8]">
          <span>{activeDept.emoji}</span>
          <span>
            {t("گفتگوی مجزای بخش:", "Isolated thread:")}{" "}
            <strong className="font-semibold text-[#E2E8F0]">{activeDept.label}</strong>
          </span>
        </div>

        {allMessages.map((m) => (
          <div
            key={m.id}
            className={[
              "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed",
              m.from === "visitor"
                ? "ms-auto rounded-ee-sm bg-[#4F46E5] text-white shadow-xs"
                : "me-auto rounded-es-sm border border-[#232A3B] bg-[#171C28] text-[#E2E8F0]",
            ].join(" ")}
          >
            <p className="whitespace-pre-wrap break-words">{m.text}</p>
            <span className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-75">
              <span>{m.time}</span>
              {m.from === "visitor" ? <Check className="h-3 w-3" /> : null}
            </span>
          </div>
        ))}

        {typingDept === selectedDeptKey ? (
          <div className="me-auto inline-flex items-center gap-1.5 rounded-2xl rounded-es-sm border border-[#232A3B] bg-[#171C28] px-3.5 py-2 text-[11px] text-[#94A3B8]">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#818CF8]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#818CF8] [animation-delay:120ms]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#818CF8] [animation-delay:240ms]" />
            <span className="ms-1">{t("پشتیبان در حال نوشتن...", "Specialist is typing...")}</span>
          </div>
        ) : null}
      </div>

      {/* Interactive Demo Composer */}
      <form
        onSubmit={sendDemo}
        className="flex items-center gap-2 border-t border-[#202636] bg-[#0B0E15] p-3"
      >
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder={t(
            `پیام آزمایشی برای ${activeDept.label}...`,
            `Try messaging ${activeDept.label}...`,
          )}
          className="h-9 flex-1 rounded-xl border border-[#262E42] bg-[#151A26] px-3 text-xs text-white placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none"
        />
        <button
          type="submit"
          aria-label={t("ارسال پیام", "Send message")}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#4F46E5] text-white transition-colors hover:bg-[#4338CA]"
        >
          <Send className="h-3.5 w-3.5 rtl:-scale-x-100" />
        </button>
      </form>
    </div>
  );
}

export function LandingPageClient({ serverData }: { readonly serverData: LandingIsrData }) {
  const { dict, t } = useApp();

  const features = [
    {
      icon: Palette,
      title: t("استودیو رنگ و ماژولار ویجت", "Pro Widget Color & Module Studio"),
      desc: t(
        "تنظیم دقیق HEX/RGB/HSL، اسلایدر Opacity، ۵ مدل دکمه لانچر و ۵ سوئیچ فعال/غیرفعال برای حذف بخش‌های اضافی.",
        "Fine-tune HEX/RGB/HSL colors, opacity slider, WCAG auto-contrast, 5 launcher styles, and 5 modular ON/OFF switches.",
      ),
      accent: "#6366F1",
    },
    {
      icon: Zap,
      title: t("صندوق گفتگوی لحظه‌ای ۳-پنلی", "3-Panel Real-Time Live Inbox"),
      desc: t(
        "ارتباط Real-Time با کانال‌های خصوصی، یادداشت داخلی تیمی، پاسخ آماده با /، پیش‌نویس ضدتداخل تب و قفل خوش‌بینانه.",
        "Private Realtime channels, team-only internal notes, / slash macros, multi-tab draft sync, and optimistic locking.",
      ),
      accent: "#22D3EE",
    },
    {
      icon: Users,
      title: t("دپارتمان‌های هوشمند انتخابی", "Safe Selectable Departments"),
      desc: t(
        "کاربر بدون ترس از حذف تصادفی، دپارتمان‌های آماده را تیک می‌زند یا دپارتمان اختصاصی با پشتیبان مجزا می‌سازد.",
        "Toggle starter departments via checkbox cards without accidental deletion, or build custom departments with dedicated specialists.",
      ),
      accent: "#10B981",
    },
    {
      icon: ShieldCheck,
      title: t("امنیت چندمستاجره و ایزوله‌سازی RLS", "Multi-Tenant Security & RLS Isolation"),
      desc: t(
        "جدا‌سازی کامل داده‌ها در سطح Workspace و Site با Composite Foreign Keys، کنترل نقش ۵ سطحی و احراز هویت Email OTP.",
        "Strict Workspace & Site isolation with composite foreign keys, 5-role server RBAC, and mandatory 6-digit Email OTP.",
      ),
      accent: "#F59E0B",
    },
    {
      icon: Code2,
      title: t("اسکریپت ایزوله زیر ۳ کیلوبایت", "Sub-3KB Isolated Embed Script"),
      desc: t(
        "بارگذاری Async بدون افت سرعت Core Web Vitals، رندر در iframe ایزوله بدون تداخل CSS و اعتبارسنجی دقیق دامنه مجاز.",
        "Zero-dependency async loader preserving Core Web Vitals, sandboxed iframe rendering, and strict allowed-domain checks.",
      ),
      accent: "#A855F7",
    },
    {
      icon: Lock,
      title: t("آپلود امن و آنالیتیکس SLA", "Verified Uploads & SLA Analytics"),
      desc: t(
        "بررسی Magic Bytes فایل‌ها، مسدودسازی SVG/HTML مخرب، Storage خصوصی با لینک کوتاه‌عمر و گزارش واقعی زمان پاسخ.",
        "Magic Bytes verification, SVG/HTML blocking, private Storage signed URLs, and real-time FRT/CSAT/SLA dashboards.",
      ),
      accent: "#EC4899",
    },
  ];

  const steps = [
    {
      num: t("۰۱", "01"),
      title: t("ساخت فضای کاری و انتخاب دپارتمان‌ها", "Create workspace & toggle departments"),
      desc: t(
        "دامنه سایت را ثبت کنید و بخش‌هایی مثل فروش، فنی یا آموزش را فقط با یک تیک فعال کنید.",
        "Register your allowed domain and enable departments like Sales, Tech Support, or Billing with one click.",
      ),
    },
    {
      num: t("۰۲", "02"),
      title: t("شخصی‌سازی رنگ و مدل دکمه در استودیو", "Customize brand & modules in Studio"),
      desc: t(
        "رنگ برند خود را با HEX/RGB وارد کنید، کنتراست WCAG را ببینید و نسخه جدید را منتشر کنید.",
        "Pick your exact brand HEX/RGB/HSL, verify WCAG contrast live, and publish versioned configs with rollback.",
      ),
    },
    {
      num: t("۰۳", "03"),
      title: t("افزودن یک خط اسکریپت و شروع پاسخ‌گویی", "Embed one script tag & go live"),
      desc: t(
        "کد کوتاه نصب را در Next.js، React، Vue، HTML، WordPress، Laravel یا Django قرار دهید و بلافاصله گفتگوها را دریافت کنید.",
        "Drop the async snippet into Next.js, React, Vue, HTML, WordPress, Laravel, or Django and answer live chats immediately.",
      ),
    },
  ];

  const heroChecks = [
    t(
      `اسکریپت سبک (${serverData.widgetBundleKb})`,
      `Lightweight script (${serverData.widgetBundleKb})`,
    ),
    t("تأیید دو مرحله‌ای Email OTP", "Two-step Email OTP auth"),
    t("پشتیبانی کامل فارسی RTL و انگلیسی LTR", "Native Persian RTL & English LTR"),
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero Section */}
        <section
          id="overview"
          className="relative scroll-mt-24 overflow-hidden border-b border-[var(--border-default)]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 inset-bs-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.22),transparent_68%)]"
          />

          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
            <div className="lg:col-span-7">
              <Badge tone="primary" dot className="mb-5">
                <Sparkles className="h-3 w-3" />
                {dict.landing.badge}
              </Badge>

              <h1 className="text-3xl leading-[1.28] font-extrabold tracking-tight text-[var(--text-primary)] sm:text-5xl">
                {dict.landing.titleA}{" "}
                <span className="bg-gradient-to-l from-[#818CF8] via-[#6366F1] to-[#22D3EE] bg-clip-text text-transparent">
                  {dict.landing.titleAccent}
                </span>
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
                {dict.landing.subtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/register">
                  <Button
                    variant="primary"
                    size="lg"
                    rightIcon={<ArrowLeft className="h-4 w-4 ltr:rotate-180" />}
                  >
                    {dict.landing.ctaPrimary}
                  </Button>
                </Link>
                <Link href="/install">
                  <Button variant="secondary" size="lg" leftIcon={<Code2 className="h-4 w-4" />}>
                    {dict.landing.ctaSecondary}
                  </Button>
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--text-muted)]">
                {heroChecks.map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success-fg)]" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="mb-3 flex items-center justify-center gap-2 text-xs font-medium text-[var(--text-muted)]">
                <Layers className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
                <span>{dict.landing.demoLabel}</span>
              </div>
              <StaticLandingWidgetShowcase />
            </div>
          </div>
        </section>

        {/* Bento Features Grid */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <Badge tone="primary" dot className="mb-4">
              <Layers className="h-3 w-3" />
              {dict.landing.featuresBadge}
            </Badge>
            <h2 className="text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
              {dict.landing.featuresTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
              {dict.landing.featuresSubtitle}
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  style={{ boxShadow: "var(--shadow-card)" }}
                  className="group rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary-soft-border)]"
                >
                  <div
                    style={{
                      backgroundColor: `${f.accent}20`,
                      color: f.accent,
                      borderColor: `${f.accent}40`,
                    }}
                    className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border"
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">{f.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="scroll-mt-24 border-y border-[var(--border-default)] bg-[var(--bg-sidebar)] py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <Badge tone="info" dot className="mb-4">
                <Workflow className="h-3 w-3" />
                {dict.landing.stepsBadge}
              </Badge>
              <h2 className="text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
                {dict.landing.stepsTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                {dict.landing.stepsSubtitle}
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {steps.map((s) => (
                <div
                  key={s.num}
                  className="relative rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft-bg)] font-mono text-sm font-bold text-[var(--primary-soft-fg)]">
                    {s.num}
                  </span>
                  <h3 className="mt-4 text-base font-bold text-[var(--text-primary)]">{s.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                    {s.desc}
                  </p>
                </div>
              ))}
            </div>

            {/* Clean Install Code Preview */}
            <div className="mt-10 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[#0B0E16]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2538] px-4 py-2.5 text-xs text-[#94A3B8]">
                <span className="font-mono">index.html / app/layout.tsx</span>
                <Link
                  href="/install"
                  className="inline-flex items-center gap-1.5 font-medium text-[#818CF8] hover:underline"
                >
                  <span>
                    {t(
                      `مشاهده راهنمای کامل نصب (${serverData.supportedFrameworksCount} فریم‌ورک و زبان)`,
                      `View full install guide (${serverData.supportedFrameworksCount} stacks & languages)`,
                    )}
                  </span>
                  <ArrowLeft className="h-3.5 w-3.5 ltr:rotate-180" />
                </Link>
              </div>
              <pre
                dir="ltr"
                className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[#E2E8F0]"
              >
                <code>{`<script\n  src="https://your-pingdesk-domain.com/widget.js"\n  data-site="pk_live_your_site_key"\n  async\n></script>`}</code>
              </pre>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section id="get-started" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:px-6">
          <div
            style={{ boxShadow: "var(--shadow-glow)" }}
            className="rounded-3xl border border-[var(--primary-soft-border)] bg-gradient-to-l from-[#171B2C] via-[#131726] to-[#1A1633] p-8 text-center sm:p-12"
          >
            <Badge tone="primary" dot className="mb-4">
              <Rocket className="h-3 w-3" />
              {dict.landing.ctaBadge}
            </Badge>
            <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
              {dict.landing.ctaBannerTitle}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-[#CBD5E1]">
              {dict.landing.ctaBannerDesc}
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href="/register">
                <Button variant="primary" size="lg">
                  {dict.landing.ctaPrimary}
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="secondary" size="lg">
                  {dict.nav.login}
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
