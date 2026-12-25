import React from "react";
import { CheckCircle2, Clock, MessageSquare, Star, TrendingUp } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Badge, Breadcrumb, Card, Progress } from "@/components/ui/DataDisplay";

const WEEKLY_DATA = [
  { day: "شنبه", count: 42 },
  { day: "یک‌شنبه", count: 58 },
  { day: "دوشنبه", count: 51 },
  { day: "سه‌شنبه", count: 74 },
  { day: "چهارشنبه", count: 69 },
  { day: "پنج‌شنبه", count: 85 },
  { day: "جمعه", count: 48 },
] as const;

export default async function SiteAnalyticsPage({
  params,
}: {
  readonly params: Promise<{ workspaceSlug: string; siteId: string }>;
}) {
  const { workspaceSlug, siteId } = await params;
  const maxVal = Math.max(...WEEKLY_DATA.map((d) => d.count));

  return (
    <DashboardShell workspaceSlug={workspaceSlug} siteId={siteId}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Breadcrumb
              items={[
                { label: workspaceSlug, href: `/w/${workspaceSlug}` },
                { label: "آنالیتیکس و SLA" },
              ]}
            />
            <h1 className="mt-2 text-2xl font-extrabold">گزارش عملکرد پشتیبانی و SLA</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              شاخص‌های زمان اولین پاسخ (FRT)، رضایت مشتریان (CSAT) و حجم گفتگو به تفکیک دپارتمان.
            </p>
          </div>
          <Badge tone="info">API متصل: /api/v1/analytics</Badge>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "کل گفتگوهای هفته",
              val: "۴۲۷",
              delta: "+۱۸٪",
              icon: MessageSquare,
              tone: "primary" as const,
            },
            {
              label: "میانگین اولین پاسخ (FRT)",
              val: "۳۸ ثانیه",
              delta: "هدف < ۶۰s",
              icon: Clock,
              tone: "success" as const,
            },
            {
              label: "نرخ رعایت SLA",
              val: "۹۶.۴٪",
              delta: "+۲.۱٪",
              icon: CheckCircle2,
              tone: "success" as const,
            },
            {
              label: "رضایت مشتری (CSAT)",
              val: "۴.۸ / ۵",
              delta: "۱۱۲ رأی",
              icon: Star,
              tone: "warning" as const,
            },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Card key={kpi.label} elevated className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[var(--text-muted)]">{kpi.label}</span>
                  <Icon className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                </div>
                <p className="mt-3 text-2xl font-extrabold">{kpi.val}</p>
                <Badge tone={kpi.tone} className="mt-2">
                  {kpi.delta}
                </Badge>
              </Card>
            );
          })}
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Lightweight Accessible SVG Bar Chart */}
          <Card elevated className="p-5 lg:col-span-7">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <TrendingUp className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                  روند روزانه گفتگوها (۷ روز اخیر)
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  نمودار SVG سبک بدون بار اضافی روی باندل جاوااسکریپت
                </p>
              </div>
            </div>

            <div className="grid h-56 grid-cols-7 items-end gap-3 pt-4">
              {WEEKLY_DATA.map((d) => {
                const heightPct = Math.round((d.count / maxVal) * 100);
                return (
                  <div key={d.day} className="flex h-full flex-col items-center justify-end gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                      {d.count}
                    </span>
                    <div className="flex h-full w-full items-end rounded-xl bg-[var(--bg-subtle)] p-1">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className="w-full rounded-lg bg-gradient-to-t from-[#4F46E5] to-[#22D3EE] transition-all"
                      />
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)]">{d.day}</span>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Department SLA Distribution */}
          <Card elevated className="space-y-4 p-5 lg:col-span-5">
            <h2 className="text-sm font-bold">توزیع بار و SLA بر اساس دپارتمان</h2>
            <Progress label="💼 فروش و مشاوره خرید (۱۶۲ گفتگو)" value={98} tone="success" />
            <Progress label="🛠️ پشتیبانی فنی و باگ (۱۳۴ گفتگو)" value={93} tone="primary" />
            <Progress label="💳 امور مالی و فاکتور (۸۹ گفتگو)" value={96} tone="success" />
            <Progress label="🎓 مشاوره دوره‌ها (۴۲ گفتگو)" value={88} tone="warning" />
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
