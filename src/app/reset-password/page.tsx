"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Lock } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { dict, pushToast } = useApp();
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
      const data = (await res.json()) as { success?: boolean; error?: { message?: string } };
      if (!res.ok || !data.success) {
        setError(data.error?.message ?? "کد بازیابی نامعتبر یا منقضی شده است.");
        return;
      }

      pushToast({
        title: "رمز عبور با موفقیت تغییر یافت",
        description: "تمام نشست‌های قبلی لغو شدند. لطفاً دوباره وارد شوید.",
        variant: "success",
      });
      router.push("/login");
    } catch {
      setError("خطا در برقراری ارتباط با سرور.");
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
          placeholder="حداقل ۸ کاراکتر (حرف + عدد)"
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
            بازگشت به ورود
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
