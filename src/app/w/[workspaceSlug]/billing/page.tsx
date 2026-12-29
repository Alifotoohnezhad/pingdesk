import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspaceBillingClient } from "@/features/dashboard/WorkspaceClients";
import { getWorkspaceBillingData } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "اشتراک و سهمیه مصرف",
  description:
    "مشاهده پلن فعال، سهمیه سایت‌ها، اعضای تیم و تعداد گفتگوهای ماهانه فضای کاری در PingDesk.",
  noIndex: true,
});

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
