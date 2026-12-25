"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail, User } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";

export default function RegisterPage() {
  const router = useRouter();
  const { dict, locale, pushToast } = useApp();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError("رمز عبور باید حداقل ۸ کاراکتر و شامل حروف انگلیسی و عدد باشد.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          locale,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.success) {
        setError(data.error?.message ?? "امکان ثبت‌نام با این اطلاعات وجود ندارد.");
        return;
      }

      pushToast({
        title: "حساب کاربری با موفقیت ایجاد شد",
        description: "اکنون وارد شوید تا کد تأیید ۶ رقمی برای شما ارسال شود.",
        variant: "success",
      });
      router.push("/login");
    } catch {
      setError("خطا در ارتباط با سرور.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title={dict.auth.registerTitle} subtitle={dict.auth.registerSubtitle}>
      <form onSubmit={onSubmit} className="space-y-4">
        <Input
          label={dict.auth.fullName}
          type="text"
          required
          minLength={2}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="علی فتوحی"
          startAdornment={<User className="h-4 w-4" />}
        />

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
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="حداقل ۸ کاراکتر (حرف + عدد)"
          hint="حداقل ۸ کاراکتر شامل حروف انگلیسی و عدد"
          startAdornment={<Lock className="h-4 w-4" />}
        />

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger-fg)]"
          >
            {error}
          </div>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          {dict.auth.registerBtn}
        </Button>

        <p className="pt-2 text-center text-xs text-[var(--text-muted)]">
          <Link href="/login" className="font-medium text-[var(--primary-soft-fg)] hover:underline">
            {dict.auth.hasAccount}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
