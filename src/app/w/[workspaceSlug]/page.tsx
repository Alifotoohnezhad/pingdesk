import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Clock,
  Inbox,
  Palette,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Badge, Card } from "@/components/ui/DataDisplay";

export default async function WorkspaceOverviewPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const defaultSiteId = "default-site";

  const quickActions = [
    {
      title: "صندوق گفتگوی زنده",
      desc: "پاسخ‌گویی لحظه‌ای به مشتریان با یادداشت داخلی و پاسخ آماده",
      href: `/w/${workspaceSlug}/s/${defaultSiteId}/inbox`,
      icon: Inbox,
      badge: "۳ گفتگوی فعال",
    },
    {
      title: "استودیو ویجت",
      desc: "تنظیم رنگ HEX/RGB/HSL، مدل لانچر و ماژول‌های ویجت",
      href: `/w/${workspaceSlug}/s/${defaultSiteId}/studio`,
      icon: Palette,
      badge: "v1 منتشرشده",
    },
    {
      title: "تیم و دپارتمان‌ها",
      desc: "فعال‌سازی دپارتمان‌ها با چک‌باکس و تعیین کارشناس مجزا",
      href: `/w/${workspaceSlug}/s/${defaultSiteId}/team`,
      icon: Users,
      badge: "۴ بخش فعال",
    },
    {
      title: "عیب‌یابی و کد نصب",
      desc: "کپی اسکریپت زیر ۳ کیلوبایت و مدیریت دامنه‌های مجاز",
      href: `/w/${workspaceSlug}/s/${defaultSiteId}/diagnostics`,
      icon: Wrench,
      badge: "دامنه امن",
    },
  ];

  return (
    <DashboardShell workspaceSlug={workspaceSlug} siteId={defaultSiteId}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge tone="primary" dot>
              فضای کاری: {workspaceSlug}
            </Badge>
            <h1 className="mt-2 text-2xl font-extrabold">نمای کلی داشبورد پشتیبانی</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              خلاصه وضعیت گفتگوهای زنده، سلامت SLA و دسترسی سریع به ابزارهای مدیریت سایت.
            </p>
          </div>
          <Link
            href={`/w/${workspaceSlug}/s/${defaultSiteId}/inbox`}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-bg)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--primary-hover)]"
          >
            <Inbox className="h-4 w-4" />
            ورود به صندوق گفتگو
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "گفتگوهای باز", value: "۱۲", icon: Inbox, tone: "primary" as const },
            {
              label: "میانگین پاسخ اولیه",
              value: "۳۸ ثانیه",
              icon: Clock,
              tone: "success" as const,
            },
            { label: "رضایت مشتریان", value: "۹۶٪", icon: BarChart3, tone: "info" as const },
            {
              label: "وضعیت امنیت RLS",
              value: "فعال",
              icon: ShieldCheck,
              tone: "success" as const,
            },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <Card key={s.label} elevated className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[var(--text-muted)]">{s.label}</span>
                  <Icon className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                </div>
                <p className="mt-3 text-2xl font-extrabold">{s.value}</p>
                <Badge tone={s.tone} className="mt-2">
                  به‌روز
                </Badge>
              </Card>
            );
          })}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {quickActions.map((card) => {
            const Icon = card.icon;
            return (
              <Link key={card.href} href={card.href}>
                <Card
                  elevated
                  className="group flex h-full flex-col justify-between p-5 transition-all hover:-translate-y-0.5 hover:border-[var(--primary-soft-border)]"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <Badge tone="neutral">{card.badge}</Badge>
                    </div>
                    <h2 className="mt-4 text-base font-bold group-hover:text-[var(--primary-soft-fg)]">
                      {card.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                      {card.desc}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary-soft-fg)]">
                    باز کردن بخش
                    <ArrowLeft className="h-3.5 w-3.5 ltr:rotate-180" />
                  </span>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </DashboardShell>
  );
}
