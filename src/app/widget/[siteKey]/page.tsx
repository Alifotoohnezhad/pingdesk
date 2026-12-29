import React from "react";
import type { Metadata } from "next";
import { WidgetApp } from "@/features/widget/WidgetApp";
import { getWidgetSsrData } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "پشتیبانی آنلاین زنده",
  description: "ویجت چت پشتیبانی آنلاین ایزوله PingDesk با اتصال زنده و پاسخ‌گویی سریع.",
  noIndex: true,
});

export default async function EmbeddedWidgetPage({
  params,
}: {
  readonly params: Promise<{ siteKey: string }>;
}) {
  const { siteKey } = await params;
  const serverData = await getWidgetSsrData(siteKey);
  return <WidgetApp siteKey={siteKey} initialServerData={serverData} />;
}
