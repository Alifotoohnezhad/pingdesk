import React from "react";
import type { Metadata } from "next";
import { AuthCardFlow } from "@/features/auth/AuthCardFlow";

export const metadata: Metadata = {
  title: "ورود امن | Sign In",
  description: "Two-step Email + 6-digit HMAC OTP secure sign-in for PingDesk.",
};

export default function LoginPage() {
  return <AuthCardFlow initialMode="login" />;
}
