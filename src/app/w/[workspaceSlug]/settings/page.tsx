import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WorkspaceSettingsClient } from "@/features/dashboard/WorkspaceClients";
import { resolveWorkspaceSiteContext } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "تنظیمات فضای کاری",
  description: "تنظیمات ظاهری، زبان، تم و پیکربندی‌های فضای کاری پشتیبانی در PingDesk.",
  noIndex: true,
});

export default async function WorkspaceSettingsPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const ctx = await resolveWorkspaceSiteContext(workspaceSlug);

  return (
    <DashboardShell
      workspaceSlug={workspaceSlug}
      userName={ctx.user.authenticated ? ctx.user.fullName : undefined}
      userEmail={ctx.user.email}
      userAvatarUrl={ctx.user.avatarUrl ?? null}
      userRole={ctx.workspaceRole}
    >
      <WorkspaceSettingsClient workspaceSlug={workspaceSlug} userRole={ctx.workspaceRole} />
    </DashboardShell>
  );
}
