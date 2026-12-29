import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "بازیابی رمز عبور",
  description: "درخواست کد امنیتی ۶ رقمی برای بازیابی رمز عبور حساب کاربری PingDesk.",
  path: "/forgot-password",
  noIndex: true,
});

export default function ForgotPasswordLayout({ children }: { readonly children: React.ReactNode }) {
  return children;
}
