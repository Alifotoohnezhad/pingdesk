import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { TeamDepartmentsClient } from "@/features/team/TeamDepartmentsClient";
import { resolveWorkspaceSiteContext } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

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
