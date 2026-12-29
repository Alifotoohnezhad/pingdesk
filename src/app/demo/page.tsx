import React from "react";
import type { Metadata } from "next";
import { InteractiveDemoPanel } from "@/features/demo/InteractiveDemoPanel";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "دموی زنده تعاملی پنل مدیریت",
  description:
    "تجربه کامل پنل مالک و پشتیبان PingDesk شامل صندوق گفتگوی زنده، استودیو طراحی ویجت، دپارتمان‌ها، پاسخ‌های آماده، مدیریت سایت‌ها و نمودارهای SLA در محیط آزمایشی کاملاً ایزوله.",
  path: "/demo",
});

export default function LiveDemoPage() {
  return <InteractiveDemoPanel />;
}
