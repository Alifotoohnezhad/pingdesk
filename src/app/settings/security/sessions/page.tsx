import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SessionManagementClient } from "@/features/settings/SettingsClients";
import { getServerUserProfile } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "نشست‌های فعال و خروج سراسری",
  description: "مشاهده وضعیت نشست فعلی و لغو سراسری نشست‌های تمام دستگاه‌ها در PingDesk.",
  path: "/settings/security/sessions",
  noIndex: true,
});

export default async function SessionManagementPage() {
  const user = await getServerUserProfile();
  return (
    <DashboardShell
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <SessionManagementClient />
    </DashboardShell>
  );
}
