import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "دعوت‌نامه عضویت در تیم پشتیبانی",
  description: "بررسی و پذیرش دعوت‌نامه امن عضویت در فضای کاری و سایت پشتیبانی PingDesk.",
  noIndex: true,
});

export default function InvitationLayout({ children }: { readonly children: React.ReactNode }) {
  return children;
}
