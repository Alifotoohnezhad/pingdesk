import React from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ProfileSettingsClient } from "@/features/settings/SettingsClients";
import { getServerUserProfile } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "تنظیمات پروفایل",
  description: "ویرایش نام نمایشی، زبان، تم ظاهری و منطقه زمانی حساب کاربری در PingDesk.",
  path: "/settings/profile",
  noIndex: true,
});

export default async function ProfileSettingsPage() {
  const user = await getServerUserProfile();
  return (
    <DashboardShell
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <ProfileSettingsClient user={user} />
    </DashboardShell>
  );
}
