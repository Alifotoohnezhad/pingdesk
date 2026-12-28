"use client";

import React, { useState } from "react";
import {
  Activity,
  ArrowUpLeft,
  CheckCircle2,
  Clock,
  Inbox,
  MessageSquare,
  ShieldCheck,
  Star,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge, Card } from "@/components/ui/DataDisplay";
import type { DemoUrgentChatPreview } from "@/features/demo/DemoAnalyticsSection";

type AgentRangeKey = "7d" | "30d";

interface AgentDayPoint {
  readonly key: string;
  readonly labelFa: string;
  readonly labelEn: string;
  readonly assigned: number;
  readonly resolved: number;
  readonly avgFrtSec: number;
}

interface AgentRangeDataset {
  readonly baseAssigned: number;
  readonly baseResolved: number;
  readonly avgFrtSec: number;
  readonly slaCompliancePct: number;
  readonly csatAvg: number;
  readonly csatCount: number;
  readonly volTrendFa: string;
  readonly volTrendEn: string;
  readonly frtTrendFa: string;
  readonly frtTrendEn: string;
  readonly slaTrendFa: string;
  readonly slaTrendEn: string;
  readonly points: readonly AgentDayPoint[];
}

const AGENT_DATASETS: Readonly<Record<AgentRangeKey, AgentRangeDataset>> = {
  "7d": {
    baseAssigned: 92,
    baseResolved: 90,
    avgFrtSec: 31,
    slaCompliancePct: 97.8,
    csatAvg: 4.91,
    csatCount: 64,
    volTrendFa: "+۱۲٪",
    volTrendEn: "+12%",
    frtTrendFa: "-۱۸٪ سریع‌تر",
    frtTrendEn: "-18% faster",
    slaTrendFa: "+۳.۴٪",
    slaTrendEn: "+3.4%",
    points: [
      { key: "sat", labelFa: "شنبه", labelEn: "Sat", assigned: 11, resolved: 11, avgFrtSec: 38 },
      { key: "sun", labelFa: "یکشنبه", labelEn: "Sun", assigned: 14, resolved: 13, avgFrtSec: 34 },
      { key: "mon", labelFa: "دوشنبه", labelEn: "Mon", assigned: 16, resolved: 16, avgFrtSec: 27 },
      { key: "tue", labelFa: "سه‌شنبه", labelEn: "Tue", assigned: 12, resolved: 12, avgFrtSec: 35 },
      {
        key: "wed",
        labelFa: "چهارشنبه",
        labelEn: "Wed",
        assigned: 15,
        resolved: 15,
        avgFrtSec: 29,
      },
      {
        key: "thu",
        labelFa: "پنج‌شنبه",
        labelEn: "Thu",
        assigned: 17,
        resolved: 16,
        avgFrtSec: 24,
      },
      { key: "fri", labelFa: "جمعه", labelEn: "Fri", assigned: 9, resolved: 9, avgFrtSec: 31 },
    ],
  },
  "30d": {
    baseAssigned: 384,
    baseResolved: 382,
    avgFrtSec: 29,
    slaCompliancePct: 98.3,
    csatAvg: 4.93,
    csatCount: 248,
    volTrendFa: "+۱۹٪",
    volTrendEn: "+19%",
    frtTrendFa: "-۲۳٪ سریع‌تر",
    frtTrendEn: "-23% faster",
    slaTrendFa: "+۴.۶٪",
    slaTrendEn: "+4.6%",
    points: [
      { key: "w1", labelFa: "هفته ۱", labelEn: "Wk 1", assigned: 84, resolved: 83, avgFrtSec: 35 },
      { key: "w2", labelFa: "هفته ۲", labelEn: "Wk 2", assigned: 96, resolved: 95, avgFrtSec: 31 },
      {
        key: "w3",
        labelFa: "هفته ۳",
        labelEn: "Wk 3",
        assigned: 102,
        resolved: 101,
        avgFrtSec: 28,
      },
      {
        key: "w4",
        labelFa: "هفته ۴",
        labelEn: "Wk 4",
        assigned: 104,
        resolved: 104,
        avgFrtSec: 25,
      },
      {
        key: "mid",
        labelFa: "میان‌دوره",
        labelEn: "Mid",
        assigned: 88,
        resolved: 87,
        avgFrtSec: 29,
      },
      {
        key: "peak",
        labelFa: "اوج ترافیک",
        labelEn: "Peak",
        assigned: 110,
        resolved: 109,
        avgFrtSec: 24,
      },
      {
        key: "now",
        labelFa: "این هفته",
        labelEn: "Now",
        assigned: 94,
        resolved: 92,
        avgFrtSec: 31,
      },
    ],
  },
};

const AGENT_CSAT_ROWS = [
  { stars: 5, percent: 86 },
  { stars: 4, percent: 11 },
  { stars: 3, percent: 2 },
  { stars: 2, percent: 1 },
  { stars: 1, percent: 0 },
] as const;

export function DemoAgentOverviewSection({
  assignedLiveTotal,
  assignedLiveOpen,
  assignedLivePending,
  assignedLiveResolved,
  topUrgentChat,
  onNavigateInbox,
  onOpenConversation,
}: {
  readonly assignedLiveTotal: number;
  readonly assignedLiveOpen: number;
  readonly assignedLivePending: number;
  readonly assignedLiveResolved: number;
  readonly topUrgentChat: DemoUrgentChatPreview | null;
  readonly onNavigateInbox: () => void;
  readonly onOpenConversation: (conversationId: string) => void;
}) {
  const { locale, t } = useApp();
  const isFa = locale === "fa";

  const [range, setRange] = useState<AgentRangeKey>("7d");
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number>(5);
  const [hoveredTopicIdx, setHoveredTopicIdx] = useState<number | null>(null);
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  const fmt = (n: number) => (isFa ? n.toLocaleString("fa-IR") : n.toLocaleString("en-US"));
  const fmtDec = (n: number) =>
    isFa ? n.toLocaleString("fa-IR", { maximumFractionDigits: 2 }) : n.toFixed(2);
  const fmtOneDec = (n: number) =>
    isFa ? n.toLocaleString("fa-IR", { maximumFractionDigits: 1 }) : n.toFixed(1);

  const ds = AGENT_DATASETS[range];
  const totalAssigned = ds.baseAssigned + assignedLiveTotal;
  const totalResolved = ds.baseResolved + assignedLiveResolved;
  const resolutionPct = Math.round((totalResolved / Math.max(1, totalAssigned)) * 100);
  const activeSeatLoad = assignedLiveOpen + assignedLivePending;
  const maxSeatCapacity = 6;
  const seatPct = Math.min(100, Math.round((activeSeatLoad / maxSeatCapacity) * 100));

  // Dual-series Area Chart geometry
  const chartW = 640;
  const chartH = 220;
  const padX = 28;
  const padTop = 20;
  const padBottom = 34;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padTop - padBottom;
  const maxY = Math.max(...ds.points.map((p) => p.assigned)) * 1.15;

  const getPt = (idx: number, val: number) => ({
    x: padX + (idx / (ds.points.length - 1)) * innerW,
    y: padTop + innerH - (val / Math.max(1, maxY)) * innerH,
  });

  const buildPath = (pts: readonly { x: number; y: number }[]) => {
    if (pts.length === 0) return "";
    let d = `M ${pts[0]!.x} ${pts[0]!.y}`;
    for (let i = 1; i < pts.length; i += 1) {
      const prev = pts[i - 1]!;
      const curr = pts[i]!;
      const cx = (prev.x + curr.x) / 2;
      d += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    return d;
  };

  const assignedPts = ds.points.map((p, i) => getPt(i, p.assigned));
  const resolvedPts = ds.points.map((p, i) => getPt(i, p.resolved));
  const assignedLine = buildPath(assignedPts);
  const resolvedLine = buildPath(resolvedPts);
  const assignedArea = `${assignedLine} L ${assignedPts[assignedPts.length - 1]!.x} ${padTop + innerH} L ${assignedPts[0]!.x} ${padTop + innerH} Z`;
  const activeDay = ds.points[hoveredDayIdx] ?? ds.points[5]!;
  const activeDayPt = assignedPts[hoveredDayIdx] ?? assignedPts[5]!;

  // Semi-Circle SLA Gauge
  const gaugeRadius = 74;
  const gaugeArcLen = Math.PI * gaugeRadius;
  const gaugeFilled = (ds.slaCompliancePct / 100) * gaugeArcLen;

  // Topic Donut
  const topics = [
    {
      id: "widget-install",
      label: t("نصب اسکریپت ویجت", "Widget Script Setup"),
      count: 41,
      percent: 44,
      color: "#6366F1",
    },
    {
      id: "csp-domains",
      label: t("تنظیم دامنه CSP", "CSP Domain Allow-List"),
      count: 29,
      percent: 31,
      color: "#22D3EE",
    },
    {
      id: "api-debug",
      label: t("رفع خطا و دیباگ API", "API & Debug Support"),
      count: 24,
      percent: 25,
      color: "#10B981",
    },
  ];
  const donutRadius = 54;
  const donutCirc = 2 * Math.PI * donutRadius;
  const donutSlices = topics.reduce<
    Array<{
      id: string;
      label: string;
      count: number;
      percent: number;
      color: string;
      dashArray: string;
      dashOffset: number;
    }>
  >((acc, item) => {
    const prevPct = acc.reduce((sum, x) => sum + x.percent, 0);
    const len = (item.percent / 100) * donutCirc;
    const offset = -(prevPct / 100) * donutCirc;
    acc.push({
      ...item,
      dashArray: `${Math.max(2, len - 3)} ${donutCirc}`,
      dashOffset: offset,
    });
    return acc;
  }, []);
  const highlightedTopic = hoveredTopicIdx !== null ? donutSlices[hoveredTopicIdx] : null;
  const maxFrtScale = 70;
  const slaLinePct = Math.round((60 / maxFrtScale) * 100);

  return (
    <div className="mx-auto max-w-7xl space-y-5 font-sans">
      {/* Agent Command Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              {t("نمای کلی و داشبورد عملکرد من", "My Support Command Center")}
            </h1>
            <Badge tone="success" dot>
              {t("scope: SELF • محدود به سایت فروشگاه اصلی", "scope: SELF • Flagship Store Only")}
            </Badge>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {t(
              "پایش لحظه‌ای گفتگوهای محول‌شده به شما، سرعت اولین پاسخ، سلامت SLA، رضایت مشتریان و موضوعات فنی.",
              "Real-time view of your assigned conversations, personal FRT, SLA health, and customer feedback.",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label={t("بازه زمانی آمار فردی", "Personal analytics range")}
            className="inline-flex rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1 text-xs"
          >
            {(
              [
                { id: "7d", label: t("۷ روز", "7D") },
                { id: "30d", label: t("۳۰ روز", "30D") },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={[
                  "cursor-pointer rounded-lg px-3 py-1.5 font-semibold transition-all",
                  range === opt.id
                    ? "bg-[var(--primary-bg)] text-white shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                ].join(" ")}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            variant="primary"
            size="sm"
            leftIcon={<Inbox className="h-4 w-4" />}
            onClick={onNavigateInbox}
          >
            {t(
              `شروع پاسخ‌گویی (${fmt(activeSeatLoad)} منتظر)`,
              `Start Replying (${activeSeatLoad} Queued)`,
            )}
          </Button>
        </div>
      </div>

      {/* Row 1: 4 Executive Personal KPI Cards with Inline Sparklines */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card elevated className="relative overflow-hidden p-5">
          <div
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(circle at top right, rgba(99,102,241,0.16), transparent 68%)",
            }}
            className="pointer-events-none absolute inset-0"
          />
          <div className="relative flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <MessageSquare className="h-3.5 w-3.5 text-[#818CF8]" />
              {t("گفتگوهای محول‌شده به من", "Assigned to Me")}
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
              <TrendingUp className="h-3 w-3" />
              {isFa ? ds.volTrendFa : ds.volTrendEn}
            </span>
          </div>
          <div className="relative mt-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-2xl font-extrabold tracking-tight tabular-nums">
                {fmt(totalAssigned)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                {t(
                  `باز: ${fmt(assignedLiveOpen)} • در انتظار: ${fmt(assignedLivePending)}`,
                  `Open: ${assignedLiveOpen} • Pending: ${assignedLivePending}`,
                )}
              </p>
            </div>
            <svg viewBox="0 0 92 34" className="h-9 w-24 shrink-0" aria-hidden="true">
              <path
                d="M2 27 C 16 23, 24 14, 38 18 C 52 21, 60 9, 74 11 C 82 12, 86 6, 90 5"
                fill="none"
                stroke="#818CF8"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </Card>

        <Card elevated className="relative overflow-hidden p-5">
          <div
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(circle at top right, rgba(34,211,238,0.14), transparent 68%)",
            }}
            className="pointer-events-none absolute inset-0"
          />
          <div className="relative flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Clock className="h-3.5 w-3.5 text-cyan-400" />
              {t("میانگین اولین پاسخ من", "My Avg. First Response")}
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
              <TrendingDown className="h-3 w-3" />
              {isFa ? ds.frtTrendFa : ds.frtTrendEn}
            </span>
          </div>
          <div className="relative mt-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-2xl font-extrabold tracking-tight tabular-nums">
                {t(`${fmt(ds.avgFrtSec)} ثانیه`, `${ds.avgFrtSec}s`)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {t("سقف SLA: زیر ۶۰ ثانیه", "SLA cap: under 60s")}
              </p>
            </div>
            <svg viewBox="0 0 92 34" className="h-9 w-24 shrink-0" aria-hidden="true">
              <path
                d="M2 8 C 16 11, 26 17, 42 15 C 56 13, 68 24, 90 27"
                fill="none"
                stroke="#22D3EE"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </Card>

        <Card elevated className="relative overflow-hidden p-5">
          <div
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(circle at top right, rgba(16,185,129,0.14), transparent 68%)",
            }}
            className="pointer-events-none absolute inset-0"
          />
          <div className="relative flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              {t("نرخ حل‌وفصل من", "My Resolution Rate")}
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
              <TrendingUp className="h-3 w-3" />
              {isFa ? ds.slaTrendFa : ds.slaTrendEn}
            </span>
          </div>
          <div className="relative mt-3 space-y-2">
            <div className="flex items-baseline justify-between">
              <p className="text-2xl font-extrabold tracking-tight tabular-nums">
                {fmt(resolutionPct)}
                {isFa ? "٪" : "%"}
              </p>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {t(`${fmt(totalResolved)} حل‌شده`, `${totalResolved} resolved`)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                style={{ width: `${Math.min(100, resolutionPct)}%` }}
                className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-teal-500"
              />
            </div>
          </div>
        </Card>

        <Card elevated className="relative overflow-hidden p-5">
          <div
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(circle at top right, rgba(245,158,11,0.14), transparent 68%)",
            }}
            className="pointer-events-none absolute inset-0"
          />
          <div className="relative flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {t("رضایت مشتریان از من", "My CSAT Rating")}
            </span>
            <span className="inline-flex items-center rounded-full bg-amber-500/12 px-2 py-0.5 text-[11px] font-semibold text-amber-400">
              {t("۹۷٪ مثبت", "97% positive")}
            </span>
          </div>
          <div className="relative mt-3 flex items-end justify-between gap-2">
            <div>
              <p className="text-2xl font-extrabold tracking-tight tabular-nums">
                {fmtDec(ds.csatAvg)}{" "}
                <span className="text-xs font-normal text-[var(--text-muted)]">
                  {t("از ۵", "/ 5")}
                </span>
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {t(`از ${fmt(ds.csatCount)} نظر ثبت‌شده`, `From ${ds.csatCount} ratings`)}
              </p>
            </div>
            <div className="flex items-center gap-0.5 pb-1 text-amber-400" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star key={s} className="h-3.5 w-3.5 fill-amber-400" />
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Row 2: Dual-Series Area Chart (8) + Personal SLA Gauge, Shift Capacity & Urgent Chat (4) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card elevated className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                {t(
                  "روند گفتگوهای محول‌شده و حل‌شده توسط من",
                  "My Assigned vs. Resolved Throughput",
                )}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {t(
                  "روی هر نقطه حرکت یا کلیک کنید تا آمار دقیق آن روز نمایش داده شود.",
                  "Hover or click any point to inspect your daily response metrics.",
                )}
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#6366F1]" />
                {t("محول‌شده به من", "Assigned")}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
                {t("حل‌شده توسط من", "Resolved")}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/80 px-3.5 py-2.5 text-xs">
            <span className="flex items-center gap-2 font-bold">
              <Activity className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
              {isFa ? activeDay.labelFa : activeDay.labelEn}
            </span>
            <div className="flex flex-wrap items-center gap-4 tabular-nums">
              <span className="text-[var(--text-secondary)]">
                {t("محول‌شده:", "Assigned:")}{" "}
                <strong className="font-bold text-[#818CF8]">{fmt(activeDay.assigned)}</strong>
              </span>
              <span className="text-[var(--text-secondary)]">
                {t("حل‌شده:", "Resolved:")}{" "}
                <strong className="font-bold text-emerald-400">{fmt(activeDay.resolved)}</strong>
              </span>
              <span className="text-[var(--text-secondary)]">
                {t("میانگین پاسخ:", "FRT:")}{" "}
                <strong className="font-bold text-cyan-400">
                  {t(`${fmt(activeDay.avgFrtSec)} ثانیه`, `${activeDay.avgFrtSec}s`)}
                </strong>
              </span>
            </div>
          </div>

          <div className="mt-4 w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="h-56 w-full min-w-[460px] select-none"
              role="img"
              aria-label={t("نمودار عملکرد فردی پشتیبان", "Personal agent throughput chart")}
            >
              <defs>
                <linearGradient id="pdAgentAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366F1" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#6366F1" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0, 0.25, 0.5, 0.75, 1].map((tRatio) => {
                const y = padTop + innerH - tRatio * innerH;
                return (
                  <line
                    key={tRatio}
                    x1={padX}
                    x2={chartW - padX}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    className="text-[var(--border-default)]"
                    strokeDasharray={tRatio === 0 ? undefined : "4 4"}
                    strokeWidth="1"
                  />
                );
              })}
              <line
                x1={activeDayPt.x}
                x2={activeDayPt.x}
                y1={padTop}
                y2={padTop + innerH}
                stroke="#818CF8"
                strokeOpacity="0.45"
                strokeDasharray="3 3"
                strokeWidth="1.5"
              />
              <path d={assignedArea} fill="url(#pdAgentAreaGrad)" />
              <path
                d={assignedLine}
                fill="none"
                stroke="#6366F1"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d={resolvedLine}
                fill="none"
                stroke="#10B981"
                strokeWidth="2.4"
                strokeDasharray="6 4"
                strokeLinecap="round"
              />
              {ds.points.map((p, idx) => {
                const aPt = assignedPts[idx]!;
                const rPt = resolvedPts[idx]!;
                const sel = idx === hoveredDayIdx;
                return (
                  <g
                    key={p.key}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredDayIdx(idx)}
                    onClick={() => setHoveredDayIdx(idx)}
                  >
                    <rect
                      x={aPt.x - 32}
                      y={padTop}
                      width={64}
                      height={innerH + padBottom}
                      fill="transparent"
                    />
                    <circle
                      cx={rPt.x}
                      cy={rPt.y}
                      r={sel ? 5 : 3.5}
                      fill="#10B981"
                      stroke="#0B0E16"
                      strokeWidth="2"
                    />
                    <circle
                      cx={aPt.x}
                      cy={aPt.y}
                      r={sel ? 6.5 : 4.2}
                      fill="#818CF8"
                      stroke="#0B0E16"
                      strokeWidth="2.5"
                    />
                    <text
                      x={aPt.x}
                      y={chartH - 8}
                      textAnchor="middle"
                      fill="currentColor"
                      className={
                        sel
                          ? "fill-[var(--text-primary)] text-[11px] font-bold"
                          : "fill-[var(--text-muted)] text-[11px]"
                      }
                    >
                      {isFa ? p.labelFa : p.labelEn}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </Card>

        {/* Personal SLA Gauge + Live Capacity + Urgent SLA Countdown */}
        <Card elevated className="flex flex-col justify-between gap-4 p-5 sm:p-6 lg:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold sm:text-base">
                {t("سلامت SLA و ظرفیت شیفت من", "My SLA Health & Shift Load")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {t("پاسخ‌گویی زیر ۶۰ ثانیه • ۰ نقض امروز", "Under 60s target • 0 breaches today")}
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
          </div>

          <div className="flex justify-center">
            <svg viewBox="0 0 200 114" className="h-28 w-48 select-none">
              <defs>
                <linearGradient id="pdAgentGaugeGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#6366F1" />
                  <stop offset="55%" stopColor="#22D3EE" />
                  <stop offset="100%" stopColor="#10B981" />
                </linearGradient>
              </defs>
              <path
                d={`M ${100 - gaugeRadius} 98 A ${gaugeRadius} ${gaugeRadius} 0 0 1 ${100 + gaugeRadius} 98`}
                fill="none"
                stroke="currentColor"
                className="text-[var(--bg-subtle)]"
                strokeWidth="15"
                strokeLinecap="round"
              />
              <path
                d={`M ${100 - gaugeRadius} 98 A ${gaugeRadius} ${gaugeRadius} 0 0 1 ${100 + gaugeRadius} 98`}
                fill="none"
                stroke="url(#pdAgentGaugeGrad)"
                strokeWidth="15"
                strokeLinecap="round"
                strokeDasharray={`${gaugeFilled} ${gaugeArcLen}`}
              />
              <text
                x="100"
                y="80"
                textAnchor="middle"
                className="fill-[var(--text-primary)] text-[22px] font-extrabold tabular-nums"
              >
                {fmtOneDec(ds.slaCompliancePct)}
                {isFa ? "٪" : "%"}
              </text>
              <text
                x="100"
                y="100"
                textAnchor="middle"
                className="fill-[var(--text-muted)] text-[11px]"
              >
                {t("انطباق شخصی با SLA", "Personal SLA Score")}
              </text>
            </svg>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-[var(--text-muted)]">
                {t("ظرفیت هم‌زمان فعلی من", "Current Seat Load")}
              </span>
              <strong className="font-bold">
                {t(
                  `${fmt(activeSeatLoad)} از ${fmt(maxSeatCapacity)} گفتگو (${fmt(seatPct)}٪)`,
                  `${activeSeatLoad}/${maxSeatCapacity} chats (${seatPct}%)`,
                )}
              </strong>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                style={{ width: `${seatPct}%` }}
                className="h-full rounded-full bg-gradient-to-l from-[#22D3EE] to-[#6366F1]"
              />
            </div>
          </div>

          {topUrgentChat ? (
            <div className="rounded-xl border border-[var(--primary-soft-border)] bg-[var(--primary-soft-bg)]/50 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-bold">
                  <span>{topUrgentChat.departmentEmoji}</span>
                  <span>{isFa ? topUrgentChat.visitorNameFa : topUrgentChat.visitorNameEn}</span>
                </span>
                <Badge tone="danger">{t("SLA ۰۰:۴۲", "SLA 00:42")}</Badge>
              </div>
              <p className="mt-1 line-clamp-1 text-[11px] text-[var(--text-secondary)]">
                {isFa ? topUrgentChat.previewFa : topUrgentChat.previewEn}
              </p>
              <button
                type="button"
                onClick={() => onOpenConversation(topUrgentChat.id)}
                className="mt-2 inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-[var(--primary-soft-fg)] hover:underline"
              >
                {t("پاسخ فوری در صندوق گفتگو", "Jump to urgent chat")}
                <ArrowUpLeft className="h-3 w-3 ltr:rotate-90" />
              </button>
            </div>
          ) : null}
        </Card>
      </div>

      {/* Row 3: Triple Operational Bento (My FRT Bars + Topic Donut + CSAT & Customer Feedback) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card elevated className="flex flex-col justify-between p-5 lg:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold">
                {t("سرعت پاسخ من در برابر سقف SLA", "My FRT vs. 60s SLA Cap")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {t("خط‌چین سبز = سقف مجاز ۶۰ ثانیه", "Dashed emerald line = 60s ceiling")}
              </p>
            </div>
            <Badge tone="success">{t("۶۰ ثانیه", "60s Cap")}</Badge>
          </div>

          <div className="relative mt-5 pt-3">
            <div
              style={{ bottom: `calc(${slaLinePct}% * 0.72 + 26px)` }}
              className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-emerald-400/65"
            />
            <div className="grid grid-cols-7 items-end gap-1.5">
              {ds.points.map((item, idx) => {
                const pct = Math.min(100, Math.round((item.avgFrtSec / maxFrtScale) * 100));
                const active = hoveredBarIdx === idx;
                return (
                  <div
                    key={item.key}
                    onMouseEnter={() => setHoveredBarIdx(idx)}
                    onMouseLeave={() => setHoveredBarIdx(null)}
                    className="group flex cursor-pointer flex-col items-center gap-1.5"
                  >
                    <span
                      className={[
                        "rounded px-1 py-0.5 text-[10px] font-semibold tabular-nums",
                        active
                          ? "bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]"
                          : "text-[var(--text-secondary)]",
                      ].join(" ")}
                    >
                      {t(`${fmt(item.avgFrtSec)}ث`, `${item.avgFrtSec}s`)}
                    </span>
                    <div className="relative flex h-36 w-full max-w-[30px] items-end rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/80 p-0.5">
                      <div
                        style={{ height: `${pct}%` }}
                        className={[
                          "w-full rounded-lg bg-gradient-to-t from-[#4F46E5] via-[#6366F1] to-[#22D3EE] transition-all duration-300",
                          active ? "brightness-115 shadow-[0_0_16px_rgba(99,102,241,0.45)]" : "",
                        ].join(" ")}
                      />
                    </div>
                    <span className="max-w-full truncate text-[10px] font-medium text-[var(--text-muted)]">
                      {isFa ? item.labelFa.slice(0, 4) : item.labelEn}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        <Card elevated className="flex flex-col justify-between p-5 lg:col-span-4">
          <div>
            <h2 className="text-sm font-bold">
              {t("تفکیک موضوعات گفتگوهای من", "My Conversation Topics")}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {t("سهم موضوعات فنی در تیکت‌های شما", "Technical topic breakdown of your queue")}
            </p>
          </div>
          <div className="my-4 flex items-center justify-center">
            <div className="relative h-36 w-36">
              <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
                <circle
                  cx="72"
                  cy="72"
                  r={donutRadius}
                  fill="none"
                  stroke="currentColor"
                  className="text-[var(--bg-subtle)]"
                  strokeWidth="16"
                />
                {donutSlices.map((s, idx) => (
                  <circle
                    key={s.id}
                    cx="72"
                    cy="72"
                    r={donutRadius}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={hoveredTopicIdx === idx ? "20" : "16"}
                    strokeDasharray={s.dashArray}
                    strokeDashoffset={s.dashOffset}
                    strokeLinecap="round"
                    className="cursor-pointer transition-all duration-200"
                    onMouseEnter={() => setHoveredTopicIdx(idx)}
                    onMouseLeave={() => setHoveredTopicIdx(null)}
                  />
                ))}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-lg font-extrabold tabular-nums">
                  {highlightedTopic
                    ? `${fmt(highlightedTopic.percent)}${isFa ? "٪" : "%"}`
                    : fmt(totalAssigned)}
                </span>
                <span className="mt-0.5 max-w-[84px] truncate text-[10px] text-[var(--text-muted)]">
                  {highlightedTopic ? highlightedTopic.label : t("کل چت‌ها", "Total")}
                </span>
              </div>
            </div>
          </div>
          <div className="space-y-1.5 text-xs">
            {donutSlices.map((s, idx) => (
              <div
                key={s.id}
                onMouseEnter={() => setHoveredTopicIdx(idx)}
                onMouseLeave={() => setHoveredTopicIdx(null)}
                className={[
                  "flex cursor-pointer items-center justify-between rounded-xl px-2.5 py-1.5 transition-colors",
                  hoveredTopicIdx === idx ? "bg-[var(--bg-subtle)]" : "",
                ].join(" ")}
              >
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                  <span className="font-medium text-[var(--text-secondary)]">{s.label}</span>
                </span>
                <span className="font-bold tabular-nums">
                  {fmt(s.count)}{" "}
                  <span className="font-normal text-[var(--text-muted)]">
                    ({fmt(s.percent)}
                    {isFa ? "٪" : "%"})
                  </span>
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card elevated className="flex flex-col justify-between gap-4 p-5 lg:col-span-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold">
                {t("توزیع امتیاز رضایت من (CSAT)", "My CSAT Breakdown")}
              </h2>
              <Badge tone="warning">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {fmtDec(ds.csatAvg)}
              </Badge>
            </div>
            <div className="space-y-2 text-xs tabular-nums">
              {AGENT_CSAT_ROWS.map((row) => (
                <div key={row.stars} className="flex items-center gap-2.5">
                  <span className="flex w-10 shrink-0 items-center gap-1 font-semibold">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {fmt(row.stars)}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      style={{ width: `${row.percent}%` }}
                      className="h-full rounded-full bg-gradient-to-l from-amber-400 to-amber-500"
                    />
                  </div>
                  <span className="w-10 shrink-0 text-end font-semibold text-[var(--text-secondary)]">
                    {fmt(row.percent)}
                    {isFa ? "٪" : "%"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t border-[var(--border-default)] pt-3 text-xs">
            <p className="font-bold text-[var(--text-secondary)]">
              {t("آخرین بازخورد مشتریان درباره شما:", "Recent Customer Feedback:")}
            </p>
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/70 p-3 space-y-1">
              <div className="flex items-center justify-between">
                <strong className="font-bold">{t("نگین کریمی", "Negin Karimi")}</strong>
                <span className="text-amber-400">★★★★★</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                {t(
                  "«راهنمایی نصب خیلی سریع و دقیق بود، مشکل زیردامنه در کمتر از ۲ دقیقه حل شد.»",
                  '"Super fast and accurate guidance — our subdomain CSP issue was resolved in 2 minutes!"',
                )}
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
