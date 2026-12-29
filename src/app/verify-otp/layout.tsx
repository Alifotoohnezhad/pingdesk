import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "تأیید کد امنیتی ۶ رقمی",
  description: "وارد کردن کد یک‌بارمصرف ارسال‌شده به ایمیل برای تکمیل احراز هویت امن در PingDesk.",
  path: "/verify-otp",
  noIndex: true,
});

export default function VerifyOtpLayout({ children }: { readonly children: React.ReactNode }) {
  return children;
}
