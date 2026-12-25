import React from "react";
import { WidgetApp } from "@/features/widget/WidgetApp";

export default async function EmbeddedWidgetPage({
  params,
}: {
  readonly params: Promise<{ siteKey: string }>;
}) {
  const { siteKey } = await params;
  return <WidgetApp siteKey={siteKey} />;
}
