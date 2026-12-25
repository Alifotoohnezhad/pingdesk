import React from "react";
import type { Metadata } from "next";
import { LandingPageClient } from "@/features/public/LandingPageClient";
import { getLandingIsrData } from "@/lib/data/server-loaders";

/**
 * Incremental Static Regeneration (ISR): prerendered at build time and revalidated every hour.
 */
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "PingDesk — پلتفرم پشتیبانی آنلاین و ویجت چت ماژولار | Live Support SaaS",
  description:
    "Multi-tenant real-time customer support platform with a sub-3KB isolated embeddable chat widget, department routing, and live inbox.",
};

export default async function LandingPage() {
  const serverData = await getLandingIsrData();
  return <LandingPageClient serverData={serverData} />;
}
