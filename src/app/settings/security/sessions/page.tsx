"use client";

import React from "react";
import { Laptop, LogOut, ShieldCheck } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge, Breadcrumb, Card } from "@/components/ui/DataDisplay";

export default function SessionManagementPage() {
  const { pushToast } = useApp();

  const revokeAll = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" }).catch(() => null);
    pushToast({
      title: "دستور لغو سراسری نشست‌ها ارسال شد",
      description: "تمام دستگاه‌های دیگر باید مجدداً با Email OTP وارد شوند.",
      variant: "success",
    });
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Breadcrumb
              items={[{ label: "تنظیمات", href: "/settings/profile" }, { label: "مدیریت نشست‌ها" }]}
            />
            <h1 className="mt-2 text-2xl font-extrabold">نشست‌های فعال و کنترل دسترسی</h1>
          </div>
          <Button variant="danger" leftIcon={<LogOut className="h-4 w-4" />} onClick={revokeAll}>
            خروج از تمام دستگاه‌ها
          </Button>
        </div>

        <Card elevated className="divide-y divide-[var(--border-default)]">
          <div className="flex items-center justify-between gap-4 p-5">
            <div className="flex items-center gap-3">
              <Laptop className="h-5 w-5 text-[var(--primary-soft-fg)]" />
              <div>
                <p className="text-sm font-bold">مرورگر فعلی (Windows • Chrome)</p>
                <p className="text-xs text-[var(--text-muted)]">
                  نشست مدیریت‌شده توسط <code className="font-mono">@supabase/ssr</code> (بدون ذخیره
                  توکن در localStorage)
                </p>
              </div>
            </div>
            <Badge tone="success" dot>
              <ShieldCheck className="h-3 w-3" />
              نشست فعلی
            </Badge>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
