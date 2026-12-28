import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { MacrosManagerClient } from "@/features/macros/MacrosManagerClient";
import { resolveWorkspaceSiteContext } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function SiteMacrosPage({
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
      userAvatarUrl={ctx.user.avatarUrl ?? null}
      userRole={ctx.siteRole ?? ctx.workspaceRole}
    >
      <MacrosManagerClient
        workspaceSlug={workspaceSlug}
        workspaceId={ctx.workspaceId}
        siteId={siteId}
      />
    </DashboardShell>
  );
}
