"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { Shield, Sliders } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Input, Switch } from "@/components/ui/FormControls";

export default function WorkspaceSettingsPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = use(params);
  const { pushToast } = useApp();
  const [wsName, setWsName] = useState("تیم پشتیبانی PingDesk");
  const [strictDomainCheck, setStrictDomainCheck] = useState(true);
  const [auditRetention, setAuditRetention] = useState(true);

  return (
    <DashboardShell workspaceSlug={workspaceSlug}>
      <div className="space-y-6">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: "تنظیمات فضای کاری" },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">تنظیمات و امنیت فضای کاری</h1>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card elevated className="space-y-4 p-5 lg:col-span-7">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Sliders className="h-4 w-4 text-[var(--primary-soft-fg)]" />
              مشخصات عمومی Workspace
            </h2>
            <Input
              label="نام فضای کاری"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
            />
            <Switch
              label="اعمال سخت‌گیرانه Origin & Allowed Domains"
              description="مسدودسازی درخواست‌های ویجت از دامنه‌های ثبت‌نشده"
              checked={strictDomainCheck}
              onChange={setStrictDomainCheck}
            />
            <Switch
              label="ثبت کامل Audit Logs"
              description="ثبت تمام تغییرات نقش‌ها، نشست‌ها و انتشار نسخه‌های ویجت"
              checked={auditRetention}
              onChange={setAuditRetention}
            />
            <Button
              variant="primary"
              onClick={() => pushToast({ title: "تنظیمات فضای کاری ذخیره شد", variant: "success" })}
            >
              ذخیره تنظیمات
            </Button>
          </Card>

          <Card elevated className="space-y-3 p-5 lg:col-span-5">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Shield className="h-4 w-4 text-[var(--success-fg)]" />
              تنظیمات حساب شخصی و امنیت
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              برای تغییر عکس پروفایل، رمز عبور، زبان، تم، نشست‌های فعال یا فعال‌سازی TOTP MFA به بخش
              تنظیمات حساب بروید:
            </p>
            <div className="flex flex-col gap-2 pt-2">
              <Link href="/settings/profile">
                <Button variant="secondary" className="w-full justify-start">
                  پروفایل، رمز عبور، تم و زبان
                </Button>
              </Link>
              <Link href="/settings/security/mfa">
                <Button variant="secondary" className="w-full justify-start">
                  احراز هویت دو مرحله‌ای TOTP (MFA)
                </Button>
              </Link>
              <Link href="/settings/security/sessions">
                <Button variant="secondary" className="w-full justify-start">
                  مدیریت نشست‌های فعال
                </Button>
              </Link>
              <Link href="/settings/notifications">
                <Button variant="secondary" className="w-full justify-start">
                  تنظیمات اعلان‌ها
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
