import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "راه‌اندازی فضای کاری و اولین سایت",
  description: "ساخت فضای کاری جدید، ثبت اولین وب‌سایت و انتخاب دپارتمان‌های پشتیبانی در PingDesk.",
  path: "/onboarding",
  noIndex: true,
});

export default function OnboardingLayout({ children }: { readonly children: React.ReactNode }) {
  return children;
}
