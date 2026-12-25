"use client";

import React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

export default function ForbiddenPage() {
  const { t } = useApp();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 text-center text-[var(--text-primary)]">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]">
        <ShieldAlert className="h-8 w-8" />
      </div>
      <p className="font-mono text-sm font-bold text-[var(--danger-fg)]">403 — FORBIDDEN</p>
      <h1 className="mt-2 text-2xl font-extrabold">{t("دسترسی غیرمجاز", "Access Forbidden")}</h1>
      <p className="mt-2 max-w-md text-sm text-[var(--text-muted)]">
        {t(
          "نقش کاربری شما اجازه دسترسی به این بخش یا این فضای کاری را ندارد. در صورت نیاز با مالک فضای کاری تماس بگیرید.",
          "Your current tenant role does not permit access to this workspace or section. Contact your workspace owner if needed.",
        )}
      </p>
      <div className="mt-6 flex gap-3">
        <Link
          href="/"
          className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium hover:bg-[var(--bg-subtle)]"
        >
          {t("صفحه اصلی", "Home")}
        </Link>
        <Link
          href="/login"
          className="rounded-xl bg-[var(--primary-bg)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--primary-hover)]"
        >
          {t("ورود با حساب دیگر", "Sign in with another account")}
        </Link>
      </div>
    </div>
  );
}
