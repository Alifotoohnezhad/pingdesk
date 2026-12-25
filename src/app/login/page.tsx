"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";

export default function LoginPage() {
  const router = useRouter();
  const { dict, locale, pushToast } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, locale }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        data?: { maskedEmail?: string; nextStep?: string };
        error?: { message?: string };
      };
      if (!res.ok || !data.success) {
        setError(data.error?.message ?? "ایمیل یا رمز عبور نادرست است.");
        return;
      }

      pushToast({
        title: "کد تأیید ۶ رقمی به ایمیل شما ارسال شد",
        description: data.data?.maskedEmail ?? email,
        variant: "success",
      });
      const masked = encodeURIComponent(data.data?.maskedEmail ?? "");
      router.push(`/verify-otp${masked ? `?email=${masked}` : ""}`);
    } catch {
      setError("خطا در برقراری ارتباط با سرور. لطفاً دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title={dict.auth.loginTitle} subtitle={dict.auth.loginSubtitle}>
      <form onSubmit={onSubmit} className="space-y-4">
        <Input
          label={dict.auth.email}
          type="email"
          dir="ltr"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
          startAdornment={<Mail className="h-4 w-4" />}
        />

        <Input
          label={dict.auth.password}
          type="password"
          dir="ltr"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          startAdornment={<Lock className="h-4 w-4" />}
        />

        <div className="flex items-center justify-end">
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-[var(--primary-soft-fg)] hover:underline"
          >
            {dict.auth.forgotLink}
          </Link>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger-fg)]"
          >
            {error}
          </div>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          {dict.auth.signInBtn}
        </Button>

        <p className="pt-2 text-center text-xs text-[var(--text-muted)]">
          <Link
            href="/register"
            className="font-medium text-[var(--primary-soft-fg)] hover:underline"
          >
            {dict.auth.noAccount}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
