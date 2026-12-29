import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { TeamDepartmentsClient } from "@/features/team/TeamDepartmentsClient";
import { resolveWorkspaceSiteContext } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "مدیریت تیم و دپارتمان‌ها",
  description:
    "دعوت اعضای جدید تیم پشتیبانی، مدیریت نقش‌های RBAC و پیکربندی دپارتمان‌های سایت در PingDesk.",
  noIndex: true,
});

export default async function SiteTeamPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string; siteId: string }>;
}) {
  const { workspaceSlug, siteId } = await params;
  const ctx = await resolveWorkspaceSiteContext(workspaceSlug, siteId);
  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      siteId={siteId}
      userName={ctx.user.authenticated ? ctx.user.fullName : undefined}
      userEmail={ctx.user.email}
    >
      <TeamDepartmentsClient
        workspaceId={ctx.workspaceId}
        workspaceSlug={workspaceSlug}
        siteId={siteId}
      />
    </DashboardShell>
  );
}
