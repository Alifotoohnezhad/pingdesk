import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspaceOverviewClient } from "@/features/dashboard/WorkspaceClients";
import { getSiteAnalyticsData, getWorkspaceOverviewData } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function WorkspaceOverviewPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const data = await getWorkspaceOverviewData(workspaceSlug);
  const analyticsResult = data.defaultSiteId
    ? await getSiteAnalyticsData(workspaceSlug, data.defaultSiteId)
    : null;

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      {...(data.defaultSiteId ? { siteId: data.defaultSiteId } : {})}
      userName={data.user.authenticated ? data.user.fullName : undefined}
      userEmail={data.user.email}
      userAvatarUrl={data.user.avatarUrl ?? null}
      userRole={data.userRole ?? null}
    >
      <WorkspaceOverviewClient
        data={data}
        {...(analyticsResult ? { analytics: analyticsResult.analytics } : {})}
      />
    </DashboardShell>
  );
}
