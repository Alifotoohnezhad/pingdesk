"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  Layers,
  Lock,
  MessageSquare,
  Palette,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { useApp } from "@/components/providers/AppProviders";
import { Badge } from "@/components/ui/DataDisplay";
import { Button } from "@/components/ui/Button";

/**
 * Static, Self-Contained Landing Hero Showcase Widget.
 * Guaranteed independent from any user's Studio customization.
 */
function StaticLandingWidgetShowcase() {
  const [selectedDept, setSelectedDept] = useState("فروش و مشاوره خرید");
  const [inputVal, setInputVal] = useState("");
  const [messages, setMessages] = useState<
    readonly {
      readonly id: string;
      readonly from: "agent" | "visitor";
      readonly text: string;
      readonly time: string;
    }[]
  >([
    {
      id: "m1",
      from: "agent",
      text: "سلام 👋 به پشتیبانی زنده خوش آمدید. چطور می‌تونیم کمکتون کنیم؟",
      time: "۱۴:۰۵",
    },
    {
      id: "m2",
      from: "visitor",
      text: "سلام! نصب ویجت روی پروژه Next.js چقدر زمان می‌بره؟",
      time: "۱۴:۰۶",
    },
    {
      id: "m3",
      from: "agent",
      text: "کمتر از ۲ دقیقه! فقط یک تگ Script با کلید اختصاصی سایت‌تون قرار می‌دید و همه‌چیز با ایزوله‌سازی کامل اجرا میشه.",
      time: "۱۴:۰۶",
    },
  ]);

  const sendDemo = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputVal.trim();
    if (!trimmed) return;
    setMessages((prev) => [
      ...prev,
      { id: `v-${Date.now()}`, from: "visitor", text: trimmed, time: "الآن" },
    ]);
    setInputVal("");
  };

  return (
    <div
      style={{ boxShadow: "var(--shadow-floating)" }}
      className="relative mx-auto w-full max-w-[390px] overflow-hidden rounded-3xl border border-[#2E374D] bg-[#11141C] text-[#F3F4F6]"
    >
      {/* Fixed Brand Indigo Header */}
      <div className="bg-gradient-to-l from-[#4F46E5] to-[#6366F1] p-4 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs">
              <MessageSquare className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold">پشتیبانی آنلاین PingDesk</p>
              <p className="flex items-center gap-1.5 text-[11px] text-indigo-100">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                پاسخ‌گویی میانگین زیر ۴۰ ثانیه
              </p>
            </div>
          </div>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-[10px]">LIVE</span>
        </div>

        {/* Department Pills */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {["فروش و مشاوره خرید", "پشتیبانی فنی", "امور مالی"].map((dept) => (
            <button
              key={dept}
              type="button"
              onClick={() => setSelectedDept(dept)}
              className={[
                "cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                selectedDept === dept
                  ? "bg-white text-[#312E81]"
                  : "bg-white/15 text-white hover:bg-white/25",
              ].join(" ")}
            >
              {dept}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Messages */}
      <div className="flex max-h-64 flex-col gap-2.5 overflow-y-auto p-4">
        <p className="text-center text-[10px] text-[#94A3B8]">دپارتمان فعال: {selectedDept}</p>
        {messages.map((m) => (
          <div
            key={m.id}
            className={[
              "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed",
              m.from === "visitor"
                ? "ms-auto rounded-ee-sm bg-[#4F46E5] text-white"
                : "me-auto rounded-es-sm border border-[#202636] bg-[#171B26] text-[#E2E8F0]",
            ].join(" ")}
          >
            <p>{m.text}</p>
            <span className="mt-1 block text-end font-mono text-[9px] opacity-70">{m.time}</span>
          </div>
        ))}
      </div>

      {/* Interactive Demo Composer */}
      <form
        onSubmit={sendDemo}
        className="flex items-center gap-2 border-t border-[#202636] bg-[#0D1017] p-3"
      >
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder="پیام آزمایشی بنویسید..."
          className="h-9 flex-1 rounded-xl border border-[#202636] bg-[#171B26] px-3 text-xs text-white placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Send message"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-[#4F46E5] text-white transition-colors hover:bg-[#4338CA]"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}

export default function LandingPage() {
  const { dict } = useApp();

  const features = [
    {
      icon: Palette,
      title: "استودیو رنگ و ماژولار ویجت",
      desc: "تنظیم دقیق HEX/RGB/HSL، اسلایدر Opacity، ۵ مدل دکمه لانچر و ۵ سوئیچ فعال/غیرفعال برای حذف بخش‌های اضافی.",
      accent: "#6366F1",
    },
    {
      icon: Zap,
      title: "صندوق گفتگوی لحظه‌ای ۳-پنلی",
      desc: "ارتباط Real-Time با کانال‌های خصوصی، یادداشت داخلی تیمی، پاسخ آماده با /، پیش‌نویس ضدتداخل تب و قفل خوش‌بینانه.",
      accent: "#22D3EE",
    },
    {
      icon: Users,
      title: "دپارتمان‌های هوشمند انتخابی",
      desc: "کاربر بدون ترس از حذف تصادفی، دپارتمان‌های آماده را تیک می‌زند یا دپارتمان اختصاصی با پشتیبان مجزا می‌سازد.",
      accent: "#10B981",
    },
    {
      icon: ShieldCheck,
      title: "امنیت چندمستاجره و ایزوله‌سازی RLS",
      desc: "جدا‌سازی کامل داده‌ها در سطح Workspace و Site با Composite Foreign Keys، کنترل نقش ۵ سطحی و احراز هویت Email OTP.",
      accent: "#F59E0B",
    },
    {
      icon: Code2,
      title: "اسکریپت ایزوله زیر ۳ کیلوبایت",
      desc: "بارگذاری Async بدون افت سرعت Core Web Vitals، رندر در iframe ایزوله بدون تداخل CSS و اعتبارسنجی دقیق دامنه مجاز.",
      accent: "#A855F7",
    },
    {
      icon: Lock,
      title: "آپلود امن و آنالیتیکس SLA",
      desc: "بررسی Magic Bytes فایل‌ها، مسدودسازی SVG/HTML مخرب، Storage خصوصی با لینک کوتاه‌عمر و گزارش واقعی زمان پاسخ.",
      accent: "#EC4899",
    },
  ];

  const steps = [
    {
      num: "۰۱",
      title: "ساخت فضای کاری و انتخاب دپارتمان‌ها",
      desc: "دامنه سایت را ثبت کنید و بخش‌هایی مثل فروش، فنی یا آموزش را فقط با یک تیک فعال کنید.",
    },
    {
      num: "۰۲",
      title: "شخصی‌سازی رنگ و مدل دکمه در استودیو",
      desc: "رنگ برند خود را با HEX/RGB وارد کنید، کنتراست WCAG را ببینید و نسخه جدید را منتشر کنید.",
    },
    {
      num: "۰۳",
      title: "افزودن یک خط اسکریپت و شروع پاسخ‌گویی",
      desc: "کد کوتاه نصب را در Next.js، React، HTML یا WordPress قرار دهید و بلافاصله گفتگوها را دریافت کنید.",
    },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[var(--border-default)]">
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
                {[
                  "اسکریپت زیر ۳ کیلوبایت",
                  "تأیید دو مرحله‌ای Email OTP",
                  "پشتیبانی کامل فارسی RTL و انگلیسی LTR",
                ].map((item) => (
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
        <section id="features" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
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
          className="border-y border-[var(--border-default)] bg-[var(--bg-sidebar)] py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-center text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
              {dict.landing.stepsTitle}
            </h2>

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
              <div className="flex items-center justify-between border-b border-[#1E2538] px-4 py-2.5 text-xs text-[#94A3B8]">
                <span className="font-mono">index.html / app/layout.tsx</span>
                <Link href="/install" className="font-medium text-[#818CF8] hover:underline">
                  مشاهده راهنمای کامل نصب ←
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
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div
            style={{ boxShadow: "var(--shadow-glow)" }}
            className="rounded-3xl border border-[var(--primary-soft-border)] bg-gradient-to-l from-[#171B2C] via-[#131726] to-[#1A1633] p-8 text-center sm:p-12"
          >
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
