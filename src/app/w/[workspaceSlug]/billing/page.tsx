import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspaceBillingClient } from "@/features/dashboard/WorkspaceClients";
import { getWorkspaceBillingData } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function WorkspaceBillingPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const { user, billing } = await getWorkspaceBillingData(workspaceSlug);

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <WorkspaceBillingClient workspaceSlug={workspaceSlug} billing={billing} />
    </DashboardShell>
  );
}
