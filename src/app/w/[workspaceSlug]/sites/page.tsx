import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspaceSitesClient } from "@/features/dashboard/WorkspaceClients";
import { getWorkspaceSitesData } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function WorkspaceSitesPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const { user, workspaceId, workspaceRole, sites } = await getWorkspaceSitesData(workspaceSlug);

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <WorkspaceSitesClient
        workspaceId={workspaceId}
        workspaceSlug={workspaceSlug}
        workspaceRole={workspaceRole}
        initialSites={sites}
      />
    </DashboardShell>
  );
}
