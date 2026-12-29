import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { MacrosManagerClient } from "@/features/macros/MacrosManagerClient";
import { resolveWorkspaceSiteContext } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "مدیریت پاسخ‌های آماده (Macros)",
  description:
    "ساخت و مدیریت پاسخ‌های آماده شخصی و تیمی با میانبر اسلش (/) برای تسریع پاسخ‌گویی پشتیبان‌ها در PingDesk.",
  noIndex: true,
});

export default async function SiteMacrosPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string; siteId: string }>;
}) {
  const { workspaceSlug, siteId } = await params;
  const ctx = await resolveWorkspaceSiteContext(workspaceSlug, siteId);

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      siteId={siteId}
      userName={ctx.user.authenticated ? ctx.user.fullName : undefined}
      userEmail={ctx.user.email}
      userAvatarUrl={ctx.user.avatarUrl ?? null}
      userRole={ctx.siteRole ?? ctx.workspaceRole}
    >
      <MacrosManagerClient
        workspaceSlug={workspaceSlug}
        workspaceId={ctx.workspaceId}
        siteId={siteId}
      />
    </DashboardShell>
  );
}
