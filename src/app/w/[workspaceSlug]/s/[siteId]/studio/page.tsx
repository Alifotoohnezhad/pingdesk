import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WidgetStudioClient } from "@/features/studio/WidgetStudioClient";
import { resolveWorkspaceSiteContext } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function SiteStudioPage({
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
      <WidgetStudioClient
        workspaceId={ctx.workspaceId}
        workspaceSlug={workspaceSlug}
        siteId={siteId}
      />
    </DashboardShell>
  );
}
