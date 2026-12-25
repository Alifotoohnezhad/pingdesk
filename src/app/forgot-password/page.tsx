"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { dict, locale, t, pushToast } = useApp();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), locale }),
      });
      setSubmitted(true);
      pushToast({
        title: t(
          "در صورت وجود حساب، کد بازیابی به ایمیل شما ارسال شد",
          "If an account exists, a recovery code has been sent to your email",
        ),
        variant: "info",
      });
      router.push("/reset-password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title={dict.auth.forgotTitle} subtitle={dict.auth.forgotSubtitle}>
      <form onSubmit={onSubmit} className="space-y-4">
        <Input
          label={dict.auth.email}
          type="email"
          dir="ltr"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
          startAdornment={<Mail className="h-4 w-4" />}
        />

        {submitted ? (
          <div className="rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] p-3 text-xs text-[var(--info-fg)]">
            {t(
              "اگر این ایمیل در سیستم ثبت شده باشد، کد ۶ رقمی بازیابی ارسال خواهد شد.",
              "If this email is registered, a 6-digit recovery code will arrive shortly.",
            )}
          </div>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          {dict.auth.sendRecoveryBtn}
        </Button>

        <p className="pt-2 text-center text-xs text-[var(--text-muted)]">
          <Link href="/login" className="font-medium text-[var(--primary-soft-fg)] hover:underline">
            {t("بازگشت به صفحه ورود", "Back to Sign In")}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
