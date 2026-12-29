import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "تعیین رمز عبور جدید",
  description: "تأیید کد بازیابی و ثبت رمز عبور جدید با لغو خودکار نشست‌های قبلی در PingDesk.",
  path: "/reset-password",
  noIndex: true,
});

export default function ResetPasswordLayout({ children }: { readonly children: React.ReactNode }) {
  return children;
}
