"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { CheckCircle2, MailOpen, ShieldCheck } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/DataDisplay";

export default function InvitationAcceptancePage({
  params,
}: {
  readonly params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const { pushToast } = useApp();
  const [accepted, setAccepted] = useState(false);

  return (
    <AuthShell
      title="دعوت به تیم پشتیبانی"
      subtitle="شما به یک فضای کاری PingDesk دعوت شده‌اید. برای پذیرش دعوت، وارد حساب خود شوید."
    >
      <div className="space-y-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <MailOpen className="h-4 w-4 text-[var(--primary-soft-fg)]" />
            دعوت‌نامه معتبر
          </span>
          <Badge tone="primary">Token: {token.slice(0, 8)}…</Badge>
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          پس از پذیرش دعوت، دسترسی‌های شما بر اساس نقش اختصاص‌داده‌شده (RBAC) در سرور فعال می‌شود و
          در جدول <code className="font-mono">audit_logs</code> ثبت می‌گردد.
        </p>

        {accepted ? (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3 text-xs text-[var(--success-fg)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>دعوت تأیید شد! اکنون وارد حساب کاربری خود شوید.</span>
          </div>
        ) : null}

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Button
            variant="primary"
            className="flex-1"
            leftIcon={<ShieldCheck className="h-4 w-4" />}
            onClick={() => {
              setAccepted(true);
              pushToast({ title: "لطفاً با ایمیل دعوت‌شده وارد شوید", variant: "success" });
            }}
          >
            پذیرش دعوت و ادامه
          </Button>
          <Link href="/login" className="flex-1">
            <Button variant="secondary" className="w-full">
              ورود به حساب
            </Button>
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
