import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WidgetStudioClient } from "@/features/studio/WidgetStudioClient";
import { getServerUserProfile } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function SiteStudioPage({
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
      <WidgetStudioClient workspaceSlug={workspaceSlug} siteId={siteId} />
    </DashboardShell>
  );
}
