import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { MfaSetupClient } from "@/features/settings/SettingsClients";
import { getServerUserProfile } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "احراز هویت دو مرحله‌ای (TOTP MFA)",
  description:
    "فعال‌سازی و مدیریت احراز هویت دو مرحله‌ای با اپلیکیشن‌های Authenticator در PingDesk.",
  path: "/settings/security/mfa",
  noIndex: true,
});

export default async function MfaSetupPage() {
  const user = await getServerUserProfile();
  return (
    <DashboardShell
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <MfaSetupClient />
    </DashboardShell>
  );
}
