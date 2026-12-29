import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspaceSitesClient } from "@/features/dashboard/WorkspaceClients";
import { getWorkspaceSitesData } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "مدیریت وب‌سایت‌ها و دامنه‌های مجاز",
  description:
    "افزودن وب‌سایت جدید، دریافت کد نصب ویجت، مدیریت دامنه‌های مجاز CSP و تغییر وضعیت سایت‌ها در PingDesk.",
  noIndex: true,
});

export default async function WorkspaceSitesPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const { user, workspaceId, workspaceRole, sites } = await getWorkspaceSitesData(workspaceSlug);

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <WorkspaceSitesClient
        workspaceId={workspaceId}
        workspaceSlug={workspaceSlug}
        workspaceRole={workspaceRole}
        initialSites={sites}
      />
    </DashboardShell>
  );
}
