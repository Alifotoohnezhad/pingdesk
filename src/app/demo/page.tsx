import React from "react";
import type { Metadata } from "next";
import { InteractiveDemoPanel } from "@/features/demo/InteractiveDemoPanel";

export const metadata: Metadata = {
  title: "دموی زنده پنل مدیریت | Live Interactive Demo",
  description:
    "Explore the full PingDesk OWNER dashboard, 3-panel Live Inbox, Pro Widget Color Studio, Departments, Sites, and Analytics in a fully isolated client-side sandbox.",
};

export default function LiveDemoPage() {
  return <InteractiveDemoPanel />;
}
