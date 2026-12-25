"use client";

import React, { useState } from "react";
import { KeyRound, ShieldCheck, Smartphone } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge, Breadcrumb, Card } from "@/components/ui/DataDisplay";
import { Input } from "@/components/ui/FormControls";

export default function MfaSetupPage() {
  const { pushToast } = useApp();
  const [code, setCode] = useState("");
  const [enrolled, setEnrolled] = useState(false);

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <Breadcrumb
            items={[
              { label: "تنظیمات", href: "/settings/profile" },
              { label: "احراز هویت TOTP MFA" },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">
            احراز هویت دو مرحله‌ای با Authenticator (TOTP)
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            علاوه بر کد Email OTP اجباری هنگام ورود، می‌توانید MFA رسمی Supabase Auth (ارتقا از AAL1
            به AAL2) را با Google Authenticator یا Authy فعال کنید.
          </p>
        </div>

        <Card elevated className="max-w-xl space-y-5 p-6">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-bold">
              <Smartphone className="h-4 w-4 text-[var(--primary-soft-fg)]" />
              وضعیت TOTP Authenticator
            </span>
            <Badge tone={enrolled ? "success" : "warning"}>
              {enrolled ? "فعال (AAL2)" : "غیرفعال (AAL1)"}
            </Badge>
          </div>

          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            پس از اتصال پروژه به Supabase با متغیرهای <code className="font-mono">.env.local</code>،
            متد رسمی{" "}
            <code className="font-mono">
              supabase.auth.mfa.enroll(&#123; factorType: &apos;totp&apos; &#125;)
            </code>{" "}
            کد QR اختصاصی تولید می‌کند.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!/^\d{6}$/.test(code)) return;
              setEnrolled(true);
              setCode("");
              pushToast({ title: "کد ۶ رقمی TOTP ثبت شد", variant: "success" });
            }}
            className="space-y-3"
          >
            <Input
              label="کد ۶ رقمی اپلیکیشن Authenticator"
              dir="ltr"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              className="font-mono tracking-widest"
              startAdornment={<KeyRound className="h-4 w-4" />}
            />
            <Button
              type="submit"
              variant="primary"
              disabled={code.length !== 6}
              leftIcon={<ShieldCheck className="h-4 w-4" />}
            >
              تأیید و فعال‌سازی TOTP
            </Button>
          </form>
        </Card>
      </div>
    </DashboardShell>
  );
}
