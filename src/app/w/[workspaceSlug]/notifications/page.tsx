import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspaceNotificationsClient } from "@/features/dashboard/WorkspaceClients";
import { getWorkspaceNotificationsData } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function NotificationsCenterPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const { user, items } = await getWorkspaceNotificationsData();

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <WorkspaceNotificationsClient workspaceSlug={workspaceSlug} initialItems={items} />
    </DashboardShell>
  );
}
