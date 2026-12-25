"use client";

import React, { use, useState } from "react";
import { Bell, CheckCheck, Clock, ShieldAlert } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Button } from "@/components/ui/Button";
import { Badge, Breadcrumb, Card } from "@/components/ui/DataDisplay";

export default function NotificationsCenterPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = use(params);
  const [items, setItems] = useState([
    {
      id: "n1",
      title: "گفتگوی فوری تخصیص‌نیافته",
      body: "مهدی کریمی در دپارتمان آموزش پیامی ارسال کرد (۴ دقیقه تا SLA).",
      time: "۵ دقیقه پیش",
      read: false,
      type: "sla",
    },
    {
      id: "n2",
      title: "نسخه جدید ویجت منتشر شد",
      body: "تنظیمات رنگ و ماژول‌های سایت اصلی به نسخه v2 ارتقا یافت.",
      time: "۲ ساعت پیش",
      read: true,
      type: "system",
    },
  ]);

  return (
    <DashboardShell workspaceSlug={workspaceSlug}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Breadcrumb
              items={[
                { label: workspaceSlug, href: `/w/${workspaceSlug}` },
                { label: "مرکز اعلان‌ها" },
              ]}
            />
            <h1 className="mt-2 text-2xl font-extrabold">مرکز اعلان‌ها (Notification Center)</h1>
          </div>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<CheckCheck className="h-4 w-4" />}
            onClick={() => setItems((prev) => prev.map((i) => ({ ...i, read: true })))}
          >
            علامت‌گذاری همه به‌عنوان خوانده‌شده
          </Button>
        </div>

        <Card className="divide-y divide-[var(--border-default)]">
          {items.map((n) => (
            <div key={n.id} className="flex items-start justify-between gap-4 p-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]">
                  {n.type === "sla" ? (
                    <ShieldAlert className="h-4 w-4" />
                  ) : (
                    <Bell className="h-4 w-4" />
                  )}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold">{n.title}</p>
                    {!n.read ? <Badge tone="primary">جدید</Badge> : null}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">{n.body}</p>
                </div>
              </div>
              <span className="flex shrink-0 items-center gap-1 text-[11px] text-[var(--text-muted)]">
                <Clock className="h-3 w-3" />
                {n.time}
              </span>
            </div>
          ))}
        </Card>
      </div>
    </DashboardShell>
  );
}
