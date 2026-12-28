import React from "react";
import { redirect } from "next/navigation";
import { UserProfilePageClient } from "@/features/profile/UserProfilePageClient";
import { getWorkspacesListData } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function UserProfilePage() {
  const { user, workspaces } = await getWorkspacesListData();
  if (!user.authenticated) {
    redirect("/login?next=/profile");
  }

  return <UserProfilePageClient user={user} workspaces={workspaces} />;
}
