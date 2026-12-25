import React from "react";
import type { Metadata } from "next";
import { InstallGuideClient } from "@/features/public/InstallGuideClient";
import { getInstallIsrData } from "@/lib/data/server-loaders";

/**
 * Incremental Static Regeneration (ISR): prerendered at build time and revalidated every hour.
 */
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "راهنمای نصب ویجت | Installation Guide",
  description:
    "Install the sub-3KB PingDesk isolated chat widget on Next.js, React, HTML, Vue/Nuxt, WordPress, Laravel, Django, or Shopify in under 2 minutes.",
};

export default async function InstallGuidePage() {
  const serverData = await getInstallIsrData();
  return <InstallGuideClient serverData={serverData} />;
}
