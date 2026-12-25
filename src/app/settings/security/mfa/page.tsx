import React from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { MfaSetupClient } from "@/features/settings/SettingsClients";
import { getServerUserProfile } from "@/lib/data/server-loaders";

export const dynamic = "force-dynamic";

export default async function MfaSetupPage() {
  const user = await getServerUserProfile();
  return (
    <DashboardShell
      userName={user.authenticated ? user.fullName : undefined}
      userEmail={user.email}
    >
      <MfaSetupClient />
    </DashboardShell>
  );
}
