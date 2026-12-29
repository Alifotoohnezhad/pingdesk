import React from "react";
import type { Metadata } from "next";
import { AuthCardFlow } from "@/features/auth/AuthCardFlow";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "ورود امن به حساب کاربری",
  description:
    "ورود دو مرحله‌ای امن به پنل پشتیبانی PingDesk با ایمیل و کد تأیید ۶ رقمی یک‌بارمصرف (HMAC OTP).",
  path: "/login",
  noIndex: true,
});

export default function LoginPage() {
  return <AuthCardFlow initialMode="login" />;
}
