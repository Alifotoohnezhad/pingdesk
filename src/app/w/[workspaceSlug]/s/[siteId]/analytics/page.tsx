import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SiteAnalyticsClient } from "@/features/dashboard/WorkspaceClients";
import { getSiteAnalyticsData, resolveWorkspaceSiteContext } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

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
