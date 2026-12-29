import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { LiveInboxWorkspace } from "@/features/inbox/LiveInboxWorkspace";
import { resolveWorkspaceSiteContext } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "صندوق گفتگوی زنده (Live Inbox)",
  description:
    "پاسخ‌گویی Real-Time به مشتریان، ثبت یادداشت داخلی، ارجاع بین دپارتمان‌ها و استفاده از پاسخ‌های آماده در PingDesk.",
  noIndex: true,
});

export default async function SiteInboxPage({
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
      fullBleed
    >
      <LiveInboxWorkspace
        workspaceId={ctx.workspaceId}
        workspaceSlug={workspaceSlug}
        siteId={siteId}
      />
    </DashboardShell>
  );
}
