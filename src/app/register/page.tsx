import React from "react";
import type { Metadata } from "next";
import { AuthCardFlow } from "@/features/auth/AuthCardFlow";

export const metadata: Metadata = {
  title: "ثبت‌نام جدید | Create Account",
  description: "Create your PingDesk multi-tenant customer support account.",
};

export default function RegisterPage() {
  return <AuthCardFlow initialMode="register" />;
}
