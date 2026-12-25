import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspacesListClient } from "@/features/dashboard/WorkspaceClients";
import { getWorkspacesListData } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function WorkspacesManagementPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const { user, workspaces } = await getWorkspacesListData(workspaceSlug);

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <WorkspacesListClient workspaceSlug={workspaceSlug} initialWorkspaces={workspaces} />
    </DashboardShell>
  );
}
