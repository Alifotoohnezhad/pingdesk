"use client";

import React from "react";
import Link from "next/link";
import { Compass } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

export default function NotFoundPage() {
  const { t } = useApp();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 text-center text-[var(--text-primary)]">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--primary-soft-border)] bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]">
        <Compass className="h-8 w-8" />
      </div>
      <p className="font-mono text-sm font-bold text-[var(--primary-soft-fg)]">404 — NOT FOUND</p>
      <h1 className="mt-2 text-2xl font-extrabold">
        {t("صفحه مورد نظر پیدا نشد", "Page Not Found")}
      </h1>
      <p className="mt-2 max-w-md text-sm text-[var(--text-muted)]">
        {t(
          "مسیری که جستجو کردید وجود ندارد یا منتقل شده است.",
          "The route you requested does not exist or has been moved.",
        )}
      </p>
      <Link
        href="/"
        className="mt-6 rounded-xl bg-[var(--primary-bg)] px-5 py-2.5 text-sm font-medium text-white hover:bg-[var(--primary-hover)]"
      >
        {t("بازگشت به صفحه اصلی", "Back to Home")}
      </Link>
    </div>
  );
}
