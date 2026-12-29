import React from "react";
import type { Metadata } from "next";
import { LandingPageClient } from "@/features/public/LandingPageClient";
import { getLandingIsrData } from "@/lib/data/server-loaders";
import { buildPageMetadata, getSiteUrl, OG_IMAGE_PATH } from "@/lib/seo/metadata";

/**
 * Incremental Static Regeneration (ISR): prerendered at build time and revalidated every hour.
 */
export const revalidate = 3600;

export const metadata: Metadata = buildPageMetadata({
  title: "PingDesk — پلتفرم پشتیبانی آنلاین و ویجت چت زنده ماژولار",
  description:
    "راه‌اندازی چت آنلاین و پشتیبانی مشتریان روی وب‌سایت در کمتر از ۲ دقیقه با ویجت ایزوله زیر ۳ کیلوبایت، صندوق گفتگوی Real-Time، دپارتمان‌بندی، استودیو طراحی و امنیت کامل Multi-Tenant RLS.",
  path: "/",
  absoluteTitle: true,
});

export default async function LandingPage() {
  const serverData = await getLandingIsrData();
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "PingDesk",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: siteUrl,
    image: `${siteUrl}${OG_IMAGE_PATH}`,
    description:
      "Multi-tenant real-time customer support platform with a sub-3KB isolated embeddable chat widget, live inbox, widget studio, and PostgreSQL RLS security.",
    inLanguage: ["fa", "en"],
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    author: {
      "@type": "Person",
      name: "Ali Fotoohnezhad",
      url: "https://github.com/Alifotoohnezhad",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingPageClient serverData={serverData} />
    </>
  );
}
