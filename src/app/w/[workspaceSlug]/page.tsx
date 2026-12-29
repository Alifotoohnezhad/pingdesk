import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspaceOverviewClient } from "@/features/dashboard/WorkspaceClients";
import { getSiteAnalyticsData, getWorkspaceOverviewData } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}): Promise<Metadata> {
  const { workspaceSlug } = await params;
  return buildPageMetadata({
    title: `نمای کلی و آمار — ${workspaceSlug}`,
    description: `داشبورد نمای کلی، شاخص‌های SLA، وضعیت سایت‌ها و گزارش عملکرد پشتیبانی فضای کاری ${workspaceSlug}.`,
    noIndex: true,
  });
}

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
