import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ProfileSettingsClient } from "@/features/settings/SettingsClients";
import { getServerUserProfile } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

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
