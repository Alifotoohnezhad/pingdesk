import React from "react";
import { WidgetApp } from "@/features/widget/WidgetApp";
import { getWidgetSsrData } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function EmbeddedWidgetPage({
  params,
}: {
  readonly params: Promise<{ siteKey: string }>;
}) {
  const { siteKey } = await params;
  const serverData = await getWidgetSsrData(siteKey);
  return <WidgetApp siteKey={siteKey} initialServerData={serverData} />;
}
