import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspaceSettingsClient } from "@/features/dashboard/WorkspaceClients";
import { getServerUserProfile } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function WorkspaceSettingsPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const user = await getServerUserProfile();

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <WorkspaceSettingsClient workspaceSlug={workspaceSlug} />
    </DashboardShell>
  );
}
