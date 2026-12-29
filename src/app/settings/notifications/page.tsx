import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { NotificationPreferencesClient } from "@/features/settings/SettingsClients";
import { getServerUserProfile } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "تنظیمات اعلان‌ها",
  description: "مدیریت اعلان‌های ایمیل، درون‌برنامه‌ای و هشدارهای گفتگوی زنده در PingDesk.",
  path: "/settings/notifications",
  noIndex: true,
});

export default async function NotificationPreferencesPage() {
  const user = await getServerUserProfile();
  return (
    <DashboardShell
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <NotificationPreferencesClient />
    </DashboardShell>
  );
}
