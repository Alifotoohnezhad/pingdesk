"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Check, Globe, Moon, Sun } from "lucide-react";
import { PingDeskLogo } from "@/components/brand/PingDeskLogo";
import { useApp } from "@/components/providers/AppProviders";

/**
 * Shared Centered Frosted-Glass Split Shell for Email + OTP Authentication Flows.
 * Strictly NO social OAuth buttons and NO SMS/phone fields.
 */
export function AuthShell({
  title,
  subtitle,
  authMode = "login",
  headerSlot,
  brandHeadline,
  brandDescription,
  children,
}: {
  readonly title?: string;
  readonly subtitle?: string;
  readonly authMode?: "login" | "register";
  readonly headerSlot?: React.ReactNode;
  readonly brandHeadline?: React.ReactNode;
  readonly brandDescription?: string;
  readonly children: React.ReactNode;
}) {
  const { dict, locale, theme, toggleLocale, toggleTheme, t } = useApp();

  const resolvedBrandHeadline =
    brandHeadline ??
    (authMode === "register" ? (
      <>
        {t("راه‌اندازی سریع تیم،", "Launch Your Team,")}
        <br />
        {t("پشتیبانی حرفه‌ای.", "Support in Seconds.")}
      </>
    ) : (
      <>
        {t("ورود امن دو مرحله‌ای،", "Two-Step Secure Login,")}
        <br />
        {t("پاسخ‌گویی در لحظه.", "Instant Support.")}
      </>
    ));

  const resolvedBrandDesc =
    brandDescription ??
    (authMode === "register"
      ? t(
          "تنها در چند ثانیه حساب کاربری بسازید، ویجت اختصاصی سایت را تنظیم کنید و پاسخ‌گویی زنده را آغاز کنید.",
          "Create your workspace in seconds, customize your isolated chat widget, and start answering live chats.",
        )
      : t(
          "حساب تیمی شما با تایید کد یک‌بارمصرف ۶ رقمی ایمیل محافظت می‌شود تا مکالمات مشتریان همیشه امن بماند.",
          "Your team workspace is protected by single-use 6-digit HMAC Email OTP so customer conversations stay safe.",
        ));

  const securityHighlights = [
    t(
      "ثبت‌نام سریع و انتقال مستقیم به ورود امن",
      "Fast onboarding directly into verified two-step sign-in",
    ),
    t(
      "ارسال کد تایید ۶ رقمی به ایمیل با اعتبار ۵ دقیقه",
      "6-digit Email OTP verification with strict 5-minute TTL",
    ),
    t(
      "بازیابی رمز عبور امن در ۳ مرحله",
      "Secure 3-step password recovery with global session revoke",
    ),
  ];

  return (
    <div
      data-auth-mode={authMode}
      className="pd-auth-scene relative flex min-h-dvh flex-col items-center justify-center overflow-x-clip px-4 py-8 text-[var(--text-primary)] sm:px-6"
    >
      {/* Ambient Obsidian + Electric Indigo Architectural Background */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="pd-auth-grid absolute inset-0" />
        <div className="pd-auth-beam absolute -inset-[20%]" />
        <div className="pd-auth-orb pd-auth-orb-1 absolute -top-[110px] right-[10%] h-[460px] w-[460px]" />
        <div className="pd-auth-orb pd-auth-orb-2 absolute -bottom-[120px] left-[8%] h-[400px] w-[400px]" />
        <div className="pd-auth-orb pd-auth-orb-3 absolute top-[42%] left-[46%] h-[300px] w-[300px]" />
      </div>

      {/* Top Glass Utility Bar */}
      <div className="relative z-10 mb-5 flex w-full max-w-[940px] flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="pd-auth-control inline-flex h-9 items-center gap-1.5 px-3 text-xs font-medium"
        >
          <ArrowRight className="h-3.5 w-3.5 ltr:rotate-180" />
          <span>{t("بازگشت به صفحه اصلی", "Back to Home")}</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/install"
            className="pd-auth-control inline-flex h-9 items-center px-3 text-xs font-medium"
          >
            {dict.nav.installGuide}
          </Link>
          <button
            type="button"
            onClick={toggleLocale}
            aria-label={dict.common.language}
            className="pd-auth-control inline-flex h-9 cursor-pointer items-center gap-1.5 px-3 text-xs font-semibold"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{locale === "fa" ? "EN" : "FA"}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? dict.common.lightMode : dict.common.darkMode}
            className="pd-auth-control inline-flex h-9 w-9 cursor-pointer items-center justify-center"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Centered Frosted Glass Split Card */}
      <main className="pd-auth-glass-card relative z-10 grid w-full max-w-[940px] grid-cols-1 md:grid-cols-12">
        {/* Form Column */}
        <section className="flex flex-col justify-center p-6 sm:p-9 md:col-span-6">
          {headerSlot}
          {title ? (
            <div className="mb-6">
              <h1 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  {subtitle}
                </p>
              ) : null}
            </div>
          ) : null}
          {children}
        </section>

        {/* Brand & Security Visual Column */}
        <aside className="pd-auth-brand-pane relative flex flex-col justify-between gap-8 p-6 sm:p-9 md:col-span-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 inset-is-8 h-44 w-44 rounded-full bg-[#6366F1]/20 blur-3xl"
          />

          <div className="relative z-10 flex items-center gap-3.5">
            <div className="shrink-0 rounded-2xl shadow-[0_12px_34px_-4px_rgba(99,102,241,0.65)]">
              <PingDeskLogo size={46} />
            </div>
            <div>
              <p className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                PingDesk
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {t("پشتیبانی زنده و هوشمند", "Smart Real-Time Support")}
              </p>
            </div>
          </div>

          <div className="relative z-10 space-y-3 transition-all duration-300">
            <h2 className="text-2xl leading-[1.42] font-extrabold text-[var(--text-primary)] sm:text-[28px]">
              {resolvedBrandHeadline}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--text-muted)] sm:text-[13px]">
              {resolvedBrandDesc}
            </p>
          </div>

          <ul className="relative z-10 space-y-3 text-xs text-[var(--text-secondary)] sm:text-[13px]">
            {securityHighlights.map((item) => (
              <li key={item} className="flex items-center gap-3">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                  style={{
                    background: "var(--auth-check-bg)",
                    border: "1px solid var(--auth-check-border)",
                    color: "var(--auth-check-fg)",
                  }}
                >
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </aside>
      </main>
    </div>
  );
}
