import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { WidgetStudioClient } from "@/features/studio/WidgetStudioClient";
import { resolveWorkspaceSiteContext } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "استودیو طراحی و تنظیمات ویجت",
  description:
    "شخصی‌سازی رنگ، تم، لانچر، پیام خوش‌آمدگویی، پیش‌نویس، انتشار نسخه‌بندی‌شده و بازگشت به نسخه قبل ویجت چت PingDesk.",
  noIndex: true,
});

export default async function SiteStudioPage({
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
    >
      <WidgetStudioClient
        workspaceId={ctx.workspaceId}
        workspaceSlug={workspaceSlug}
        siteId={siteId}
      />
    </DashboardShell>
  );
}
