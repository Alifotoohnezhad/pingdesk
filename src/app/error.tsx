"use client";

import React from "react";
import Link from "next/link";
import { AlertOctagon } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

export default function ErrorBoundaryPage({
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  const { t } = useApp();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 text-center text-[var(--text-primary)]">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-fg)]">
        <AlertOctagon className="h-8 w-8" />
      </div>
      <p className="font-mono text-sm font-bold text-[var(--danger-fg)]">500 — APPLICATION ERROR</p>
      <h1 className="mt-2 text-2xl font-extrabold">
        {t("خطای غیرمنتظره‌ای رخ داد", "Unexpected Error")}
      </h1>
      <p className="mt-2 max-w-md text-sm text-[var(--text-muted)]">
        {t(
          "جزئیات داخلی خطا به دلایل امنیتی نمایش داده نمی‌شود. لطفاً دوباره تلاش کنید.",
          "Internal error details are masked for security. Please try again.",
        )}
      </p>
      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="cursor-pointer rounded-xl bg-[var(--primary-bg)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--primary-hover)]"
        >
          {t("تلاش مجدد", "Try Again")}
        </button>
        <Link
          href="/"
          className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium"
        >
          {t("صفحه اصلی", "Home")}
        </Link>
      </div>
    </div>
  );
}
