import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UserProfilePageClient } from "@/features/profile/UserProfilePageClient";
import { getWorkspacesListData } from "@/lib/data/server-loaders";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "پروفایل کاربری و امنیت حساب",
  description:
    "مدیریت اطلاعات فردی، تصویر پروفایل، وضعیت دسترسی، MFA و نشست‌های فعال حساب کاربری در PingDesk.",
  path: "/profile",
  noIndex: true,
});

export default async function UserProfilePage() {
  const { user, workspaces } = await getWorkspacesListData();
  if (!user.authenticated) {
    redirect("/login?next=/profile");
  }

  return <UserProfilePageClient user={user} workspaces={workspaces} />;
}
