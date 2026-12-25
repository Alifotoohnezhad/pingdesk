import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { TeamDepartmentsClient } from "@/features/team/TeamDepartmentsClient";

export default async function SiteTeamPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string; siteId: string }>;
}) {
  const { workspaceSlug, siteId } = await params;
  return (
    <DashboardShell workspaceSlug={workspaceSlug} siteId={siteId}>
      <TeamDepartmentsClient workspaceSlug={workspaceSlug} siteId={siteId} />
    </DashboardShell>
  );
}
