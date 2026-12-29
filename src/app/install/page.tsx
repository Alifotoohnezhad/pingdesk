import React from "react";
import type { Metadata } from "next";
import { InstallGuideClient } from "@/features/public/InstallGuideClient";
import { getInstallIsrData } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

/**
 * Incremental Static Regeneration (ISR): prerendered at build time and revalidated every hour.
 */
export const revalidate = 3600;

export const metadata: Metadata = buildPageMetadata({
  title: "راهنمای نصب ویجت چت آنلاین",
  description:
    "آموزش گام‌به‌گام نصب ویجت چت ایزوله زیر ۳ کیلوبایت PingDesk روی Next.js، React، HTML، Vue/Nuxt، WordPress، Laravel، Django و Shopify در کمتر از ۲ دقیقه.",
  path: "/install",
});

export default async function InstallGuidePage() {
  const serverData = await getInstallIsrData();
  return <InstallGuideClient serverData={serverData} />;
}
