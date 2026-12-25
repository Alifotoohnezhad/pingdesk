import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { LiveInboxWorkspace } from "@/features/inbox/LiveInboxWorkspace";

export default async function SiteInboxPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string; siteId: string }>;
}) {
  const { workspaceSlug, siteId } = await params;

  return (
    <DashboardShell workspaceSlug={workspaceSlug} siteId={siteId} fullBleed>
      <LiveInboxWorkspace workspaceSlug={workspaceSlug} siteId={siteId} />
    </DashboardShell>
  );
}
