"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Lock } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { localizeApiError } from "@/lib/errors/localize-api-error";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { dict, locale, t, pushToast } = useApp();
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim(), newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: { code?: string; message?: string };
      };
      if (!res.ok || !data.success) {
        setError(
          localizeApiError(data.error, locale, {
            fa: "کد بازیابی نامعتبر یا منقضی شده است.",
            en: "Invalid or expired recovery code.",
          }),
        );
        return;
      }

      pushToast({
        title: t("رمز عبور با موفقیت تغییر یافت", "Password updated successfully"),
        description: t(
          "تمام نشست‌های قبلی لغو شدند. لطفاً دوباره وارد شوید.",
          "All previous sessions were revoked. Please sign in again.",
        ),
        variant: "success",
      });
      router.push("/login");
    } catch {
      setError(t("خطا در برقراری ارتباط با سرور.", "Server connection error."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title={dict.auth.resetTitle} subtitle={dict.auth.resetSubtitle}>
      <form onSubmit={onSubmit} className="space-y-4">
        <Input
          label={dict.auth.otpCode}
          type="text"
          inputMode="numeric"
          dir="ltr"
          maxLength={6}
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="123456"
          className="font-mono tracking-widest"
          startAdornment={<KeyRound className="h-4 w-4" />}
        />

        <Input
          label={dict.auth.newPassword}
          type="password"
          dir="ltr"
          required
          minLength={8}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder={t("حداقل ۸ کاراکتر (حرف + عدد)", "At least 8 chars (letters + numbers)")}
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
          {dict.auth.resetBtn}
        </Button>

        <p className="pt-2 text-center text-xs text-[var(--text-muted)]">
          <Link href="/login" className="font-medium text-[var(--primary-soft-fg)] hover:underline">
            {t("بازگشت به ورود", "Back to Sign In")}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
