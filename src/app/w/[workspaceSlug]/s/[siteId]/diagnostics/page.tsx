import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SiteDiagnosticsClient } from "@/features/dashboard/WorkspaceClients";
import { getSiteDiagnosticsData } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function SiteDiagnosticsPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string; siteId: string }>;
}) {
  const { workspaceSlug, siteId } = await params;
  const { user, diagnostics } = await getSiteDiagnosticsData(workspaceSlug, siteId);

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      siteId={siteId}
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <SiteDiagnosticsClient workspaceSlug={workspaceSlug} diagnostics={diagnostics} />
    </DashboardShell>
  );
}
