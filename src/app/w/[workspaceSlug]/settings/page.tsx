import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspaceSettingsClient } from "@/features/dashboard/WorkspaceClients";
import { resolveWorkspaceSiteContext } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function WorkspaceSettingsPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const ctx = await resolveWorkspaceSiteContext(workspaceSlug);

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      userName={ctx.user.authenticated ? ctx.user.fullName : undefined}
      userEmail={ctx.user.email}
      userAvatarUrl={ctx.user.avatarUrl ?? null}
      userRole={ctx.workspaceRole}
    >
      <WorkspaceSettingsClient workspaceSlug={workspaceSlug} userRole={ctx.workspaceRole} />
    </DashboardShell>
  );
}
