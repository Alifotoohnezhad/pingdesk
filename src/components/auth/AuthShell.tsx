"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, Lock, MailCheck, ShieldCheck } from "lucide-react";
import { PingDeskLogo } from "@/components/brand/PingDeskLogo";
import { useApp } from "@/components/providers/AppProviders";

/**
 * Shared Split-Screen Shell for Email + OTP Authentication Flows.
 * Strictly NO social OAuth buttons and NO SMS/phone fields.
 */
export function AuthShell({
  title,
  subtitle,
  children,
}: {
  readonly title: string;
  readonly subtitle: string;
  readonly children: React.ReactNode;
}) {
  const { dict } = useApp();

  return (
    <div className="grid min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:grid-cols-12">
      {/* Form Column */}
      <div className="flex flex-col justify-between p-6 sm:p-10 lg:col-span-6 xl:col-span-5">
        <div className="flex items-center justify-between">
          <Link href="/">
            <PingDeskLogo size={32} showWordmark />
          </Link>
          <Link
            href="/install"
            className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            {dict.nav.installGuide}
          </Link>
        </div>

        <div className="mx-auto my-10 w-full max-w-md">
          <h1 className="text-2xl font-extrabold text-[var(--text-primary)]">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--success-fg)]" />
          <span>{dict.auth.securityNote}</span>
        </div>
      </div>

      {/* Product Security Visual Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-s border-[var(--border-default)] bg-[#0C0F18] p-12 text-white lg:col-span-6 lg:flex xl:col-span-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(99,102,241,0.28),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(34,211,238,0.16),transparent_50%)]"
        />

        <div className="relative z-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-200">
            <Lock className="h-3.5 w-3.5" />
            معماری امنیتی Zero-Trust
          </span>
          <h2 className="mt-6 max-w-lg text-3xl leading-snug font-extrabold">
            هر ورود با کد یک‌بارمصرف ایمیلی و توکن سرور-محور محافظت می‌شود
          </h2>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-300">
            پیش از تأیید کد ۶ رقمی ارسال‌شده به ایمیل، هیچ نشست (Session) فعالی برای دسترسی به
            داده‌های تیم یا گفتگوها صادر نمی‌شود.
          </p>
        </div>

        <div className="relative z-10 grid max-w-xl gap-4 sm:grid-cols-2">
          {[
            {
              icon: MailCheck,
              title: "کد ۶ رقمی HMAC-SHA256",
              desc: "یک‌بارمصرف، انقضای ۵ دقیقه‌ای، حداکثر ۵ تلاش و مصرف اتمیک در PostgreSQL.",
            },
            {
              icon: ShieldCheck,
              title: "ایزوله‌سازی کامل Multi-Tenant",
              desc: "سیاست‌های سخت‌گیرانه RLS روی دیتابیس، کانال‌های Realtime و فایل‌های پیوست.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md"
              >
                <Icon className="mb-2.5 h-5 w-5 text-indigo-300" />
                <h3 className="text-sm font-bold text-white">{card.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{card.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="relative z-10 flex items-center gap-6 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            بدون ذخیره توکن در localStorage
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            محافظت CSRF و Rate-Limit توزیع‌شده
          </span>
        </div>
      </div>
    </div>
  );
}
