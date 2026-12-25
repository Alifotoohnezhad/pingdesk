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
  const { t, pushToast } = useApp();
  const [accepted, setAccepted] = useState(false);

  return (
    <AuthShell
      title={t("دعوت به تیم پشتیبانی", "Support Team Invitation")}
      subtitle={t(
        "شما به یک فضای کاری PingDesk دعوت شده‌اید. برای پذیرش دعوت، وارد حساب خود شوید.",
        "You have been invited to join a PingDesk workspace. Sign in with the invited email to accept.",
      )}
    >
      <div className="space-y-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <MailOpen className="h-4 w-4 text-[var(--primary-soft-fg)]" />
            {t("دعوت‌نامه معتبر", "Valid Invitation")}
          </span>
          <Badge tone="primary">Token: {token.slice(0, 8)}…</Badge>
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          {t(
            "پس از پذیرش دعوت، دسترسی‌های شما بر اساس نقش اختصاص‌داده‌شده (RBAC) در سرور فعال می‌شود و در جدول audit_logs ثبت می‌گردد.",
            "Upon acceptance, your server-side RBAC permissions are activated and logged in audit_logs.",
          )}
        </p>

        {accepted ? (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] p-3 text-xs text-[var(--success-fg)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              {t(
                "دعوت تأیید شد! اکنون وارد حساب کاربری خود شوید.",
                "Invitation confirmed! Sign in to access the workspace.",
              )}
            </span>
          </div>
        ) : null}

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Button
            variant="primary"
            className="flex-1"
            leftIcon={<ShieldCheck className="h-4 w-4" />}
            onClick={() => {
              setAccepted(true);
              pushToast({
                title: t(
                  "لطفاً با ایمیل دعوت‌شده وارد شوید",
                  "Please sign in with the invited email",
                ),
                variant: "success",
              });
            }}
          >
            {t("پذیرش دعوت و ادامه", "Accept & Continue")}
          </Button>
          <Link href="/login" className="flex-1">
            <Button variant="secondary" className="w-full">
              {t("ورود به حساب", "Sign In")}
            </Button>
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
