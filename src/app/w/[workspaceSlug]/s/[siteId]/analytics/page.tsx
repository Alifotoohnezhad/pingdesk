import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SiteAnalyticsClient } from "@/features/dashboard/WorkspaceClients";
import { getSiteAnalyticsData, resolveWorkspaceSiteContext } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "آمار، عملکرد و گزارش SLA",
  description:
    "تحلیل میانگین زمان پاسخ اول، نرخ رضایت مشتریان (CSAT)، حجم گفتگوها و وضعیت SLA سایت در PingDesk.",
  noIndex: true,
});

export default async function SiteAnalyticsPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string; siteId: string }>;
}) {
  const { workspaceSlug, siteId } = await params;
  const [ctx, { user, analytics }] = await Promise.all([
    resolveWorkspaceSiteContext(workspaceSlug, siteId),
    getSiteAnalyticsData(workspaceSlug, siteId),
  ]);

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      siteId={siteId}
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <SiteAnalyticsClient
        workspaceId={ctx.workspaceId}
        workspaceSlug={workspaceSlug}
        siteId={siteId}
        analytics={analytics}
      />
    </DashboardShell>
  );
}
