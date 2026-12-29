import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspaceNotificationsClient } from "@/features/dashboard/WorkspaceClients";
import { getWorkspaceNotificationsData } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "مرکز اعلان‌های فضای کاری",
  description: "مشاهده اعلان‌های گفتگوهای جدید، ارجاع‌ها و رویدادهای سیستمی فضای کاری در PingDesk.",
  noIndex: true,
});

export default async function NotificationsCenterPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const { user, items } = await getWorkspaceNotificationsData();

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <WorkspaceNotificationsClient workspaceSlug={workspaceSlug} initialItems={items} />
    </DashboardShell>
  );
}
