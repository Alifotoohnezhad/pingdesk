import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WidgetStudioClient } from "@/features/studio/WidgetStudioClient";

export default async function SiteStudioPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string; siteId: string }>;
}) {
  const { workspaceSlug, siteId } = await params;
  return (
    <DashboardShell workspaceSlug={workspaceSlug} siteId={siteId}>
      <WidgetStudioClient workspaceSlug={workspaceSlug} siteId={siteId} />
    </DashboardShell>
  );
}
