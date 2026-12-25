import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { TeamDepartmentsClient } from "@/features/team/TeamDepartmentsClient";
import { getServerUserProfile } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function SiteTeamPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string; siteId: string }>;
}) {
  const [{ workspaceSlug, siteId }, user] = await Promise.all([params, getServerUserProfile()]);
  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      siteId={siteId}
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <TeamDepartmentsClient workspaceSlug={workspaceSlug} siteId={siteId} />
    </DashboardShell>
  );
}
