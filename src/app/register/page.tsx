import React from "react";
import type { Metadata } from "next";
import { AuthCardFlow } from "@/features/auth/AuthCardFlow";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "ساخت حساب کاربری جدید",
  description:
    "ایجاد حساب کاربری جدید در پلتفرم پشتیبانی آنلاین PingDesk و راه‌اندازی اولین فضای کاری و ویجت چت وب‌سایت.",
  path: "/register",
  noIndex: true,
});

export default function RegisterPage() {
  return <AuthCardFlow initialMode="register" />;
}
