import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspacesListClient } from "@/features/dashboard/WorkspaceClients";
import { getWorkspacesListData } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "فضاهای کاری من",
  description: "مشاهده و جابه‌جایی بین تمام فضاهای کاری ایزوله و ساخت فضای کاری جدید در PingDesk.",
  noIndex: true,
});

export default async function WorkspacesManagementPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const { user, workspaces } = await getWorkspacesListData();

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <WorkspacesListClient workspaceSlug={workspaceSlug} initialWorkspaces={workspaces} />
    </DashboardShell>
  );
}
