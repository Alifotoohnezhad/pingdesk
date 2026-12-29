"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { localizeApiError } from "@/lib/errors/localize-api-error";

function VerifyOtpForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { dict, locale, t, pushToast, clearAuthDraft } = useApp();
  const maskedEmail = params.get("email") ?? "";
  const isSignup = params.get("mode") === "signup";
  const rawNext = params.get("next") ?? "";
  const safeNext =
    rawNext.startsWith("/") &&
    !rawNext.startsWith("//") &&
    !rawNext.startsWith("/login") &&
    !rawNext.startsWith("/register") &&
    !rawNext.startsWith("/verify-otp") &&
    rawNext !== "/onboarding" &&
    rawNext !== "/onboarding/workspace"
      ? rawNext
      : null;

  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(45);
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const code = digits.join("");

  const handleDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, "");
    if (clean.length > 1) {
      // Support pasting full 6-digit OTP
      const next = clean.slice(0, 6).split("");
      const padded = [...next, ...Array(Math.max(0, 6 - next.length)).fill("")].slice(0, 6);
      setDigits(padded);
      inputsRef.current[Math.min(5, clean.length - 1)]?.focus();
      return;
    }
    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (clean && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(code)) {
      setError(t("لطفاً هر ۶ رقم کد تأیید را به درستی وارد کنید.", "Please enter all 6 digits."));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        data?: { redirectTo?: string; workspaceSlug?: string | null };
        error?: { code?: string; message?: string };
      };
      if (!res.ok || !data.success) {
        setError(
          localizeApiError(data.error, locale, {
            fa: "کد واردشده نادرست یا منقضی شده است.",
            en: "Invalid or expired verification code.",
          }),
        );
        return;
      }

      clearAuthDraft();
      pushToast({ title: t("ورود با موفقیت تأیید شد", "Sign-in verified"), variant: "success" });
      const serverRedirect =
        typeof data.data?.redirectTo === "string" && data.data.redirectTo.startsWith("/")
          ? data.data.redirectTo
          : "/onboarding";
      router.replace(safeNext ?? serverRedirect);
    } catch {
      setError(t("خطا در ارتباط با سرور.", "Server connection error."));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/resend-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: { code?: string; message?: string };
      };
      if (!res.ok || !data.success) {
        setError(
          localizeApiError(data.error, locale, {
            fa: "امکان ارسال مجدد کد وجود ندارد.",
            en: "Unable to resend verification code.",
          }),
        );
        return;
      }
      setCooldown(60);
      setDigits(["", "", "", "", "", ""]);
      inputsRef.current[0]?.focus();
      pushToast({
        title: t(
          "کد جدید ارسال شد و کد قبلی باطل گردید",
          "New code sent and previous code invalidated",
        ),
        variant: "info",
      });
    } catch {
      setError(t("خطا در ارسال مجدد کد.", "Failed to resend code."));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      title={
        isSignup
          ? t("تأیید مالکیت ایمیل ثبت‌نام", "Verify Your Email Address")
          : dict.auth.verifyTitle
      }
      subtitle={
        isSignup
          ? t(
              `کد ۶ رقمی ارسال‌شده به ${maskedEmail || "ایمیل شما"} را برای فعال‌سازی حساب وارد کنید.`,
              `Enter the 6-digit code sent to ${maskedEmail || "your email"} to activate your account.`,
            )
          : maskedEmail
            ? `${dict.auth.verifySubtitle} (${maskedEmail})`
            : dict.auth.verifySubtitle
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <div dir="ltr" className="grid grid-cols-6 gap-2.5">
          {digits.map((digit, i) => (
            <input
              key={i}
              ref={(el) => {
                inputsRef.current[i] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              maxLength={6}
              aria-label={`Digit ${i + 1}`}
              value={digit}
              onChange={(e) => handleDigitChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className="h-13 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-center font-mono text-xl font-bold text-[var(--text-primary)] transition-all outline-none focus:border-[var(--primary-border)] focus:ring-2 focus:ring-[var(--primary-focus)] focus:outline-none focus-visible:outline-none"
            />
          ))}
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger-fg)]"
          >
            {error}
          </div>
        ) : null}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          disabled={code.length !== 6}
          className="w-full"
        >
          {dict.auth.verifyBtn}
        </Button>

        <div className="flex items-center justify-between pt-2 text-xs">
          <button
            type="button"
            disabled={cooldown > 0 || resending}
            onClick={handleResend}
            className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[var(--primary-soft-fg)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {cooldown > 0
              ? t(`ارسال مجدد تا ${cooldown} ثانیه`, `Resend in ${cooldown}s`)
              : dict.auth.resendBtn}
          </button>
          <Link
            href={isSignup ? "/register" : "/login"}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            {t("تغییر ایمیل", "Change email")}
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[var(--bg-canvas)]" />}>
      <VerifyOtpForm />
    </Suspense>
  );
}
