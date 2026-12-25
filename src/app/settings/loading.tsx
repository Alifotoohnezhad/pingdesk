import React from "react";
import { Skeleton } from "@/components/ui/DataDisplay";

export default function SettingsLoading() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-6 bg-[var(--bg-canvas)] p-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-8 w-72" />
      </div>
      <Skeleton className="h-96 w-full rounded-2xl" />
    </div>
  );
}
