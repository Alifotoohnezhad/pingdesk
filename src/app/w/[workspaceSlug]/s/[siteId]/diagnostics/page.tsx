import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SiteDiagnosticsClient } from "@/features/dashboard/WorkspaceClients";
import { getSiteDiagnosticsData } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "عیب‌یابی و وضعیت سلامت ویجت",
  description:
    "بررسی کلید سایت، دامنه‌های مجاز CSP، وضعیت اتصال Realtime و سلامت نصب ویجت چت در PingDesk.",
  noIndex: true,
});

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
