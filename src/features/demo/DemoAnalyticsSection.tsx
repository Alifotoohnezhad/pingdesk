"use client";

import React, { useState } from "react";
import {
  Activity,
  ArrowUpLeft,
  CheckCircle2,
  Clock,
  Flame,
  Inbox,
  MessageSquare,
  ShieldCheck,
  Star,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Avatar, Badge, Card } from "@/components/ui/DataDisplay";

export type DemoQuickNavTarget = "inbox" | "team";
type TimeRangeKey = "7d" | "30d" | "90d";

interface RangeDataPoint {
  readonly key: string;
  readonly labelFa: string;
  readonly labelEn: string;
  readonly incoming: number;
  readonly resolved: number;
  readonly avgFrtSec: number;
}

interface RangeDataset {
  readonly baseTotal: number;
  readonly baseResolved: number;
  readonly avgFrtSec: number;
  readonly slaCompliancePct: number;
  readonly volTrendFa: string;
  readonly volTrendEn: string;
  readonly frtTrendFa: string;
  readonly frtTrendEn: string;
  readonly slaTrendFa: string;
  readonly slaTrendEn: string;
  readonly points: readonly RangeDataPoint[];
}

const RANGE_DATASETS: Readonly<Record<TimeRangeKey, RangeDataset>> = {
  "7d": {
    baseTotal: 464,
    baseResolved: 445,
    avgFrtSec: 33,
    slaCompliancePct: 98.4,
    volTrendFa: "+۱۸٪ رشد",
    volTrendEn: "+18%",
    frtTrendFa: "-۲۲٪ سریع‌تر",
    frtTrendEn: "-22% faster",
    slaTrendFa: "+۴.۲٪ بهبود",
    slaTrendEn: "+4.2%",
    points: [
      { key: "sat", labelFa: "شنبه", labelEn: "Sat", incoming: 44, resolved: 41, avgFrtSec: 42 },
      { key: "sun", labelFa: "یکشنبه", labelEn: "Sun", incoming: 58, resolved: 54, avgFrtSec: 36 },
      { key: "mon", labelFa: "دوشنبه", labelEn: "Mon", incoming: 76, resolved: 73, avgFrtSec: 29 },
      { key: "tue", labelFa: "سه‌شنبه", labelEn: "Tue", incoming: 64, resolved: 61, avgFrtSec: 38 },
      {
        key: "wed",
        labelFa: "چهارشنبه",
        labelEn: "Wed",
        incoming: 82,
        resolved: 79,
        avgFrtSec: 31,
      },
      {
        key: "thu",
        labelFa: "پنج‌شنبه",
        labelEn: "Thu",
        incoming: 91,
        resolved: 88,
        avgFrtSec: 27,
      },
      { key: "fri", labelFa: "جمعه", labelEn: "Fri", incoming: 52, resolved: 50, avgFrtSec: 34 },
    ],
  },
  "30d": {
    baseTotal: 1937,
    baseResolved: 1862,
    avgFrtSec: 31,
    slaCompliancePct: 98.8,
    volTrendFa: "+۲۴٪ رشد",
    volTrendEn: "+24%",
    frtTrendFa: "-۲۶٪ سریع‌تر",
    frtTrendEn: "-26% faster",
    slaTrendFa: "+۵.۱٪ بهبود",
    slaTrendEn: "+5.1%",
    points: [
      { key: "w1", labelFa: "هفته ۱", labelEn: "Wk 1", incoming: 62, resolved: 59, avgFrtSec: 39 },
      { key: "w2", labelFa: "هفته ۲", labelEn: "Wk 2", incoming: 74, resolved: 71, avgFrtSec: 35 },
      { key: "w3", labelFa: "هفته ۳", labelEn: "Wk 3", incoming: 86, resolved: 83, avgFrtSec: 30 },
      { key: "w4", labelFa: "هفته ۴", labelEn: "Wk 4", incoming: 94, resolved: 91, avgFrtSec: 27 },
      {
        key: "mid",
        labelFa: "میان‌دوره",
        labelEn: "Mid",
        incoming: 79,
        resolved: 76,
        avgFrtSec: 32,
      },
      {
        key: "peak",
        labelFa: "اوج کمپین",
        labelEn: "Peak",
        incoming: 97,
        resolved: 95,
        avgFrtSec: 25,
      },
      {
        key: "now",
        labelFa: "این هفته",
        labelEn: "Now",
        incoming: 88,
        resolved: 86,
        avgFrtSec: 29,
      },
    ],
  },
  "90d": {
    baseTotal: 5817,
    baseResolved: 5642,
    avgFrtSec: 29,
    slaCompliancePct: 99.1,
    volTrendFa: "+۳۷٪ رشد",
    volTrendEn: "+37%",
    frtTrendFa: "-۳۱٪ سریع‌تر",
    frtTrendEn: "-31% faster",
    slaTrendFa: "+۶.۴٪ بهبود",
    slaTrendEn: "+6.4%",
    points: [
      { key: "m1", labelFa: "دوره ۱", labelEn: "P1", incoming: 54, resolved: 51, avgFrtSec: 41 },
      { key: "m2", labelFa: "دوره ۲", labelEn: "P2", incoming: 68, resolved: 65, avgFrtSec: 36 },
      { key: "m3", labelFa: "دوره ۳", labelEn: "P3", incoming: 77, resolved: 74, avgFrtSec: 33 },
      { key: "m4", labelFa: "دوره ۴", labelEn: "P4", incoming: 85, resolved: 82, avgFrtSec: 30 },
      { key: "m5", labelFa: "دوره ۵", labelEn: "P5", incoming: 90, resolved: 88, avgFrtSec: 28 },
      { key: "m6", labelFa: "دوره ۶", labelEn: "P6", incoming: 96, resolved: 94, avgFrtSec: 25 },
      { key: "m7", labelFa: "دوره ۷", labelEn: "P7", incoming: 92, resolved: 90, avgFrtSec: 27 },
    ],
  },
};

const HEATMAP_SHIFTS = [
  { key: "morning", fa: "صبح", en: "AM", loads: [12, 19, 28, 21, 31, 34, 14] },
  { key: "noon", fa: "ظهر", en: "Noon", loads: [24, 35, 48, 39, 52, 56, 22] },
  { key: "evening", fa: "عصر", en: "PM", loads: [21, 33, 41, 46, 49, 43, 25] },
  { key: "night", fa: "شب", en: "Night", loads: [8, 11, 16, 14, 19, 23, 9] },
] as const;

const HEATMAP_DAYS = [
  { fa: "ش", en: "Sa", fullFa: "شنبه", fullEn: "Saturday" },
  { fa: "ی", en: "Su", fullFa: "یکشنبه", fullEn: "Sunday" },
  { fa: "د", en: "Mo", fullFa: "دوشنبه", fullEn: "Monday" },
  { fa: "س", en: "Tu", fullFa: "سه‌شنبه", fullEn: "Tuesday" },
  { fa: "چ", en: "We", fullFa: "چهارشنبه", fullEn: "Wednesday" },
  { fa: "پ", en: "Th", fullFa: "پنج‌شنبه", fullEn: "Thursday" },
  { fa: "ج", en: "Fr", fullFa: "جمعه", fullEn: "Friday" },
] as const;

const CSAT_DISTRIBUTION = [
  { stars: 5, percent: 84, count: 168 },
  { stars: 4, percent: 11, count: 22 },
  { stars: 3, percent: 3, count: 6 },
  { stars: 2, percent: 1, count: 2 },
  { stars: 1, percent: 1, count: 2 },
] as const;

const SPECIALIST_LEADERBOARD = [
  {
    nameFa: "آرش کاظمی",
    nameEn: "Arash Kazemi",
    roleFa: "مالک",
    roleEn: "OWNER",
    resolved: 142,
    frtSec: 26,
    csat: 4.96,
    activeLoad: 4,
    maxLoad: 6,
    online: true,
  },
  {
    nameFa: "نیلوفر احمدی",
    nameEn: "Niloofar Ahmadi",
    roleFa: "مدیر",
    roleEn: "ADMIN",
    resolved: 128,
    frtSec: 31,
    csat: 4.91,
    activeLoad: 3,
    maxLoad: 6,
    online: true,
  },
  {
    nameFa: "سهیل مرادی",
    nameEn: "Soheil Moradi",
    roleFa: "سرپرست",
    roleEn: "SUPERVISOR",
    resolved: 116,
    frtSec: 35,
    csat: 4.88,
    activeLoad: 2,
    maxLoad: 6,
    online: true,
  },
  {
    nameFa: "مریم حسینی",
    nameEn: "Maryam Hosseini",
    roleFa: "پشتیبان",
    roleEn: "AGENT",
    resolved: 94,
    frtSec: 39,
    csat: 4.84,
    activeLoad: 1,
    maxLoad: 6,
    online: false,
  },
] as const;

export interface DemoUrgentChatPreview {
  readonly id: string;
  readonly visitorNameFa: string;
  readonly visitorNameEn: string;
  readonly previewFa: string;
  readonly previewEn: string;
  readonly departmentEmoji: string;
}

export function DemoAnalyticsSection({
  totalLiveConversations,
  openLiveConversations,
  pendingLiveConversations,
  resolvedLiveConversations,
  topOpenChat,
  onNavigateTab,
  onOpenConversation,
}: {
  readonly totalLiveConversations: number;
  readonly openLiveConversations: number;
  readonly pendingLiveConversations: number;
  readonly resolvedLiveConversations: number;
  readonly topOpenChat: DemoUrgentChatPreview | null;
  readonly onNavigateTab: (tab: DemoQuickNavTarget) => void;
  readonly onOpenConversation: (conversationId: string) => void;
}) {
  const { locale, t } = useApp();
  const isFa = locale === "fa";
  const [range, setRange] = useState<TimeRangeKey>("7d");
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number>(5);
  const [hoveredDeptIdx, setHoveredDeptIdx] = useState<number | null>(null);
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const [hoveredHeat, setHoveredHeat] = useState<{
    readonly shiftFa: string;
    readonly shiftEn: string;
    readonly dayFa: string;
    readonly dayEn: string;
    readonly count: number;
  } | null>(null);

  const fmt = (n: number) => (isFa ? n.toLocaleString("fa-IR") : n.toLocaleString("en-US"));
  const fmtDec = (n: number) =>
    isFa ? n.toLocaleString("fa-IR", { maximumFractionDigits: 2 }) : n.toFixed(2);
  const fmtOneDec = (n: number) =>
    isFa ? n.toLocaleString("fa-IR", { maximumFractionDigits: 1 }) : n.toFixed(1);

  const dataset = RANGE_DATASETS[range];
  const totalConversations = dataset.baseTotal + totalLiveConversations;
  const totalResolved = dataset.baseResolved + resolvedLiveConversations;
  const resolutionRate = Math.round((totalResolved / Math.max(1, totalConversations)) * 100);

  // Department breakdown for Donut chart
  const deptSegments = [
    {
      id: "sales",
      label: t("فروش و مشاوره", "Sales"),
      count: 186 + openLiveConversations,
      color: "#6366F1",
    },
    {
      id: "tech",
      label: t("پشتیبانی فنی", "Technical"),
      count: 148 + pendingLiveConversations,
      color: "#22D3EE",
    },
    {
      id: "billing",
      label: t("امور مالی", "Billing"),
      count: 89 + resolvedLiveConversations,
      color: "#10B981",
    },
    {
      id: "onboarding",
      label: t("آموزش و راهنما", "Onboarding"),
      count: 44,
      color: "#F59E0B",
    },
  ];
  const deptTotal = deptSegments.reduce((acc, s) => acc + s.count, 0);

  // Dual-Series Area Chart SVG geometry (viewBox 0 0 640 220)
  const chartW = 640;
  const chartH = 220;
  const padX = 28;
  const padTop = 20;
  const padBottom = 34;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padTop - padBottom;
  const maxVol = 100;

  const getPoint = (idx: number, val: number) => {
    const x = padX + (idx / (dataset.points.length - 1)) * innerW;
    const y = padTop + innerH - (val / maxVol) * innerH;
    return { x, y };
  };

  const incomingPts = dataset.points.map((d, i) => getPoint(i, d.incoming));
  const resolvedPts = dataset.points.map((d, i) => getPoint(i, d.resolved));

  const buildSmoothPath = (pts: readonly { x: number; y: number }[]) => {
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

  const incomingLinePath = buildSmoothPath(incomingPts);
  const resolvedLinePath = buildSmoothPath(resolvedPts);
  const incomingAreaPath = `${incomingLinePath} L ${incomingPts[incomingPts.length - 1]!.x} ${padTop + innerH} L ${incomingPts[0]!.x} ${padTop + innerH} Z`;
  const activeDay = dataset.points[hoveredDayIdx] ?? dataset.points[5]!;
  const activeDayPt = incomingPts[hoveredDayIdx] ?? incomingPts[5]!;
  const activeDayResPct = Math.round((activeDay.resolved / Math.max(1, activeDay.incoming)) * 100);

  // Donut Ring SVG math
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const donutSlices = deptSegments.reduce<
    Array<{
      id: string;
      label: string;
      count: number;
      percent: number;
      color: string;
      dashArray: string;
      dashOffset: number;
    }>
  >((acc, seg) => {
    const prevUsed = acc.reduce((sum, item) => sum + item.count, 0);
    const ratio = seg.count / Math.max(1, deptTotal);
    const len = ratio * circumference;
    const offset = -(prevUsed / Math.max(1, deptTotal)) * circumference;
    acc.push({
      id: seg.id,
      label: seg.label,
      count: seg.count,
      percent: Math.round(ratio * 100),
      color: seg.color,
      dashArray: `${Math.max(2, len - 3)} ${circumference}`,
      dashOffset: offset,
    });
    return acc;
  }, []);

  const highlightedDept = hoveredDeptIdx !== null ? donutSlices[hoveredDeptIdx] : null;
  const slaThresholdSec = 60;
  const maxFrtScale = 70;
  const slaLinePct = Math.round((slaThresholdSec / maxFrtScale) * 100);

  // Semi-Circle SLA Gauge arc math (r = 76, half-circumference = pi * 76 ≈ 238.76)
  const gaugeRadius = 76;
  const gaugeArcLen = Math.PI * gaugeRadius;
  const gaugeFilled = (dataset.slaCompliancePct / 100) * gaugeArcLen;

  return (
    <div className="mx-auto max-w-7xl space-y-5 font-sans">
      {/* Unified Executive Command Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              {t("داشبورد نمای کلی و تحلیل عملکرد", "Command Center & SLA Analytics")}
            </h1>
            <Badge tone="success" dot>
              {t("SLA پایدار • ۳ کارشناس آنلاین", "SLA Healthy • 3 Agents Online")}
            </Badge>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {t(
              "نمای یکپارچه وضعیت لحظه‌ای گفتگوها، انطباق SLA، توزیع دپارتمان‌ها، ساعات اوج ترافیک و عملکرد تیم.",
              "Unified real-time command center for conversation volume, SLA compliance, peak hours, and team performance.",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Interactive 7D / 30D / 90D Range Switcher */}
          <div
            role="group"
            aria-label={t("بازه زمانی گزارش", "Analytics time range")}
            className="inline-flex rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1 text-xs"
          >
            {(
              [
                { id: "7d", label: t("۷ روز", "7D") },
                { id: "30d", label: t("۳۰ روز", "30D") },
                { id: "90d", label: t("۹۰ روز", "90D") },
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
            onClick={() => onNavigateTab("inbox")}
          >
            {t(
              `صندوق گفتگو (${fmt(openLiveConversations)} باز)`,
              `Live Inbox (${openLiveConversations} Open)`,
            )}
          </Button>
        </div>
      </div>

      {/* Row 1: 4 Executive KPI Cards with Inline Gradient Sparklines */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: Total Volume + Sparkline */}
        <Card
          elevated
          className="relative overflow-hidden p-5 transition-all hover:border-[var(--primary-soft-border)]"
        >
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
              {t("کل گفتگوهای دوره", "Total Conversations")}
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
              <TrendingUp className="h-3 w-3" />
              {isFa ? dataset.volTrendFa : dataset.volTrendEn}
            </span>
          </div>
          <div className="relative mt-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-2xl font-extrabold tracking-tight tabular-nums">
                {fmt(totalConversations)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                {t(
                  `باز: ${fmt(openLiveConversations)} • در انتظار: ${fmt(pendingLiveConversations)}`,
                  `Open: ${openLiveConversations} • Pending: ${pendingLiveConversations}`,
                )}
              </p>
            </div>
            <svg viewBox="0 0 92 34" className="h-9 w-24 shrink-0" aria-hidden="true">
              <path
                d="M2 28 C 16 25, 22 14, 36 18 C 50 22, 58 8, 72 10 C 80 11, 86 5, 90 4"
                fill="none"
                stroke="#818CF8"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </Card>

        {/* KPI 2: Avg First Response + Sparkline */}
        <Card
          elevated
          className="relative overflow-hidden p-5 transition-all hover:border-[var(--primary-soft-border)]"
        >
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
              {t("میانگین اولین پاسخ (FRT)", "Avg. First Response")}
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
              <TrendingDown className="h-3 w-3" />
              {isFa ? dataset.frtTrendFa : dataset.frtTrendEn}
            </span>
          </div>
          <div className="relative mt-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-2xl font-extrabold tracking-tight tabular-nums">
                {t(`${fmt(dataset.avgFrtSec)} ثانیه`, `${dataset.avgFrtSec}s`)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {t("سقف مجاز SLA: ۶۰ ثانیه", "SLA ceiling: under 60s")}
              </p>
            </div>
            <svg viewBox="0 0 92 34" className="h-9 w-24 shrink-0" aria-hidden="true">
              <path
                d="M2 8 C 16 10, 26 18, 40 15 C 54 12, 66 23, 90 27"
                fill="none"
                stroke="#22D3EE"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </Card>

        {/* KPI 3: Resolution & SLA Progress */}
        <Card
          elevated
          className="relative overflow-hidden p-5 transition-all hover:border-[var(--primary-soft-border)]"
        >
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
              {t("نرخ حل‌وفصل", "Resolution Rate")}
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
              <TrendingUp className="h-3 w-3" />
              {isFa ? dataset.slaTrendFa : dataset.slaTrendEn}
            </span>
          </div>
          <div className="relative mt-3 space-y-2">
            <div className="flex items-baseline justify-between">
              <p className="text-2xl font-extrabold tracking-tight tabular-nums">
                {fmt(resolutionRate)}
                {isFa ? "٪" : "%"}
              </p>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {t(`${fmt(totalResolved)} حل‌شده`, `${totalResolved} resolved`)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                style={{ width: `${Math.min(100, resolutionRate)}%` }}
                className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-teal-500 transition-all duration-300"
              />
            </div>
          </div>
        </Card>

        {/* KPI 4: Customer CSAT */}
        <Card
          elevated
          className="relative overflow-hidden p-5 transition-all hover:border-[var(--primary-soft-border)]"
        >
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
              {t("امتیاز رضایت (CSAT)", "Customer CSAT")}
            </span>
            <span className="inline-flex items-center rounded-full bg-amber-500/12 px-2 py-0.5 text-[11px] font-semibold text-amber-400">
              {t("۹۸٪ رضایت", "98% positive")}
            </span>
          </div>
          <div className="relative mt-3 flex items-end justify-between gap-2">
            <div>
              <p className="text-2xl font-extrabold tracking-tight tabular-nums">
                {fmtDec(4.92)}{" "}
                <span className="text-xs font-normal text-[var(--text-muted)]">
                  {t("از ۵", "/ 5")}
                </span>
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {t(`از ${fmt(200)} امتیاز ثبت‌شده`, "From 200 verified ratings")}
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

      {/* Row 2: Dual-Series Area Chart (8 cols) + Semi-Circle SLA Gauge & Live Queue Pulse (4 cols) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Chart 1: Interactive Weekly/Period Area Chart */}
        <Card elevated className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                {t("روند گفتگوهای دریافتی در برابر حل‌شده", "Incoming vs. Resolved Throughput")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {t(
                  "روی هر نقطه حرکت یا کلیک کنید تا جزئیات دقیق آن بازه نمایش داده شود.",
                  "Hover or click any point to inspect exact period volume and response speed.",
                )}
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#6366F1]" />
                {t("دریافت‌شده", "Incoming")}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
                {t("حل‌شده", "Resolved")}
              </span>
            </div>
          </div>

          {/* Interactive Active Day Breakdown Strip */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/80 px-3.5 py-2.5 text-xs">
            <span className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
              <Activity className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
              {isFa ? activeDay.labelFa : activeDay.labelEn}
            </span>
            <div className="flex flex-wrap items-center gap-4 tabular-nums">
              <span className="text-[var(--text-secondary)]">
                {t("دریافتی:", "Incoming:")}{" "}
                <strong className="font-bold text-[#818CF8]">{fmt(activeDay.incoming)}</strong>
              </span>
              <span className="text-[var(--text-secondary)]">
                {t("حل‌شده:", "Resolved:")}{" "}
                <strong className="font-bold text-emerald-400">{fmt(activeDay.resolved)}</strong>
              </span>
              <span className="text-[var(--text-secondary)]">
                {t("نرخ حل:", "Rate:")}{" "}
                <strong className="font-bold text-[var(--text-primary)]">
                  {fmt(activeDayResPct)}
                  {isFa ? "٪" : "%"}
                </strong>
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
              aria-label={t("نمودار روند گفتگوها", "Conversation volume trend chart")}
            >
              <defs>
                <linearGradient id="pdIncomingAreaPro" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366F1" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#6366F1" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0, 25, 50, 75, 100].map((tick) => {
                const y = padTop + innerH - (tick / maxVol) * innerH;
                return (
                  <line
                    key={tick}
                    x1={padX}
                    x2={chartW - padX}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    className="text-[var(--border-default)]"
                    strokeDasharray={tick === 0 ? undefined : "4 4"}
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

              <path d={incomingAreaPath} fill="url(#pdIncomingAreaPro)" />
              <path
                d={incomingLinePath}
                fill="none"
                stroke="#6366F1"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d={resolvedLinePath}
                fill="none"
                stroke="#10B981"
                strokeWidth="2.4"
                strokeDasharray="6 4"
                strokeLinecap="round"
              />

              {dataset.points.map((d, idx) => {
                const inPt = incomingPts[idx]!;
                const resPt = resolvedPts[idx]!;
                const selected = idx === hoveredDayIdx;
                return (
                  <g
                    key={d.key}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredDayIdx(idx)}
                    onClick={() => setHoveredDayIdx(idx)}
                  >
                    <rect
                      x={inPt.x - 32}
                      y={padTop}
                      width={64}
                      height={innerH + padBottom}
                      fill="transparent"
                    />
                    <circle
                      cx={resPt.x}
                      cy={resPt.y}
                      r={selected ? 5 : 3.5}
                      fill="#10B981"
                      stroke="#0B0E16"
                      strokeWidth="2"
                    />
                    <circle
                      cx={inPt.x}
                      cy={inPt.y}
                      r={selected ? 6.5 : 4.2}
                      fill="#818CF8"
                      stroke="#0B0E16"
                      strokeWidth="2.5"
                    />
                    <text
                      x={inPt.x}
                      y={chartH - 8}
                      textAnchor="middle"
                      fill="currentColor"
                      className={
                        selected
                          ? "fill-[var(--text-primary)] text-[11px] font-bold"
                          : "fill-[var(--text-muted)] text-[11px]"
                      }
                    >
                      {isFa ? d.labelFa : d.labelEn}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </Card>

        {/* Chart 2: Semi-Circle SLA Health Gauge + Live Queue Pulse + Top Urgent Chat */}
        <Card elevated className="flex flex-col justify-between gap-4 p-5 sm:p-6 lg:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                {t("سلامت SLA و نبض صف زنده", "SLA Health & Live Queue")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {t("درصد پاسخ‌گویی زیر سقف ۶۰ ثانیه", "Replies delivered under 60s target")}
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
          </div>

          {/* Semi-Circle Arc Gauge */}
          <div className="flex flex-col items-center justify-center">
            <svg
              viewBox="0 0 200 118"
              className="h-28 w-52 select-none"
              role="img"
              aria-label={t("گیج سلامت SLA", "SLA health gauge")}
            >
              <defs>
                <linearGradient id="pdSlaGaugeGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#6366F1" />
                  <stop offset="55%" stopColor="#22D3EE" />
                  <stop offset="100%" stopColor="#10B981" />
                </linearGradient>
              </defs>
              <path
                d={`M ${100 - gaugeRadius} 100 A ${gaugeRadius} ${gaugeRadius} 0 0 1 ${100 + gaugeRadius} 100`}
                fill="none"
                stroke="currentColor"
                className="text-[var(--bg-subtle)]"
                strokeWidth="15"
                strokeLinecap="round"
              />
              <path
                d={`M ${100 - gaugeRadius} 100 A ${gaugeRadius} ${gaugeRadius} 0 0 1 ${100 + gaugeRadius} 100`}
                fill="none"
                stroke="url(#pdSlaGaugeGrad)"
                strokeWidth="15"
                strokeLinecap="round"
                strokeDasharray={`${gaugeFilled} ${gaugeArcLen}`}
              />
              <text
                x="100"
                y="82"
                textAnchor="middle"
                className="fill-[var(--text-primary)] text-[22px] font-extrabold tabular-nums"
              >
                {fmtOneDec(dataset.slaCompliancePct)}
                {isFa ? "٪" : "%"}
              </text>
              <text
                x="100"
                y="102"
                textAnchor="middle"
                className="fill-[var(--text-muted)] text-[11px]"
              >
                {t("انطباق کامل با SLA", "Full SLA Compliance")}
              </text>
            </svg>
          </div>

          {/* 3 Live Queue Status Tiles */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <button
              type="button"
              onClick={() => onNavigateTab("inbox")}
              className="cursor-pointer rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/80 p-2.5 transition-colors hover:border-[var(--primary-border)]"
            >
              <p className="text-lg font-extrabold text-[var(--primary-soft-fg)] tabular-nums">
                {fmt(openLiveConversations)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">{t("باز", "Open")}</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab("inbox")}
              className="cursor-pointer rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/80 p-2.5 transition-colors hover:border-amber-400/50"
            >
              <p className="text-lg font-extrabold text-amber-400 tabular-nums">
                {fmt(pendingLiveConversations)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">{t("در انتظار", "Pending")}</p>
            </button>
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/80 p-2.5">
              <p className="text-lg font-extrabold text-emerald-400 tabular-nums">
                {fmt(totalResolved)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">{t("حل‌شده", "Resolved")}</p>
            </div>
          </div>

          {/* Urgent Open Chat Quick-Jump Card */}
          {topOpenChat ? (
            <div className="rounded-xl border border-[var(--primary-soft-border)] bg-[var(--primary-soft-bg)]/50 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                  <span>{topOpenChat.departmentEmoji}</span>
                  <span>{isFa ? topOpenChat.visitorNameFa : topOpenChat.visitorNameEn}</span>
                </span>
                <Badge tone="danger">{t("نیازمند پاسخ", "Needs Reply")}</Badge>
              </div>
              <p className="mt-1 line-clamp-1 text-[11px] text-[var(--text-secondary)]">
                {isFa ? topOpenChat.previewFa : topOpenChat.previewEn}
              </p>
              <button
                type="button"
                onClick={() => onOpenConversation(topOpenChat.id)}
                className="mt-2 inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-[var(--primary-soft-fg)] hover:underline"
              >
                {t("باز کردن مستقیم گفتگو در صندوق", "Jump to conversation in Inbox")}
                <ArrowUpLeft className="h-3 w-3 ltr:rotate-90" />
              </button>
            </div>
          ) : null}
        </Card>
      </div>

      {/* Row 3: Triple Operational Bento (Department Donut + Peak Hours Heatmap + FRT SLA Bars) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Box 1: Department Share Donut */}
        <Card elevated className="flex flex-col justify-between p-5 lg:col-span-4">
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {t("توزیع گفتگوها بر اساس دپارتمان", "Conversations by Department")}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {t("سهم هر بخش از کل تیکت‌های ورودی", "Share of incoming chats per department")}
            </p>
          </div>

          <div className="my-4 flex items-center justify-center">
            <div className="relative h-40 w-40">
              <svg viewBox="0 0 156 156" className="h-full w-full -rotate-90">
                <circle
                  cx="78"
                  cy="78"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  className="text-[var(--bg-subtle)]"
                  strokeWidth="17"
                />
                {donutSlices.map((slice, idx) => (
                  <circle
                    key={slice.id}
                    cx="78"
                    cy="78"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={hoveredDeptIdx === idx ? "21" : "17"}
                    strokeDasharray={slice.dashArray}
                    strokeDashoffset={slice.dashOffset}
                    strokeLinecap="round"
                    className="cursor-pointer transition-all duration-200"
                    onMouseEnter={() => setHoveredDeptIdx(idx)}
                    onMouseLeave={() => setHoveredDeptIdx(null)}
                  />
                ))}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-lg font-extrabold tabular-nums">
                  {highlightedDept
                    ? `${fmt(highlightedDept.percent)}${isFa ? "٪" : "%"}`
                    : fmt(deptTotal)}
                </span>
                <span className="mt-0.5 max-w-[90px] truncate text-[11px] text-[var(--text-muted)]">
                  {highlightedDept ? highlightedDept.label : t("کل گفتگوها", "Total Chats")}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            {donutSlices.map((slice, idx) => (
              <div
                key={slice.id}
                onMouseEnter={() => setHoveredDeptIdx(idx)}
                onMouseLeave={() => setHoveredDeptIdx(null)}
                className={[
                  "flex cursor-pointer items-center justify-between rounded-xl px-2.5 py-1.5 text-xs transition-colors",
                  hoveredDeptIdx === idx ? "bg-[var(--bg-subtle)]" : "",
                ].join(" ")}
              >
                <span className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="font-medium text-[var(--text-secondary)]">{slice.label}</span>
                </span>
                <span className="font-bold tabular-nums text-[var(--text-primary)]">
                  {fmt(slice.count)}{" "}
                  <span className="font-normal text-[var(--text-muted)]">
                    ({fmt(slice.percent)}
                    {isFa ? "٪" : "%"})
                  </span>
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* Box 2: Peak Hours Traffic Heatmap */}
        <Card elevated className="flex flex-col justify-between p-5 lg:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                {t("نقشه حرارتی ساعات اوج گفتگو", "Peak Hours Activity Heatmap")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {hoveredHeat
                  ? t(
                      `${hoveredHeat.dayFa} (${hoveredHeat.shiftFa}): ${fmt(hoveredHeat.count)} گفتگو`,
                      `${hoveredHeat.dayEn} (${hoveredHeat.shiftEn}): ${hoveredHeat.count} chats`,
                    )
                  : t(
                      "برای مشاهده حجم دقیق، روی هر خانه حرکت کنید.",
                      "Hover any cell to inspect exact shift chat load.",
                    )}
              </p>
            </div>
            <Flame className="h-4 w-4 shrink-0 text-[#818CF8]" />
          </div>

          <div className="my-4 space-y-2 text-[11px]">
            <div className="grid grid-cols-8 gap-1.5 text-center text-[var(--text-muted)]">
              <span />
              {HEATMAP_DAYS.map((day) => (
                <span key={day.en} className="font-semibold">
                  {isFa ? day.fa : day.en}
                </span>
              ))}
            </div>
            {HEATMAP_SHIFTS.map((shift) => (
              <div key={shift.key} className="grid grid-cols-8 items-center gap-1.5">
                <span className="truncate font-medium text-[var(--text-muted)]">
                  {isFa ? shift.fa : shift.en}
                </span>
                {shift.loads.map((val, dayIdx) => {
                  const dayMeta = HEATMAP_DAYS[dayIdx]!;
                  const intensity =
                    val >= 45
                      ? "bg-[#6366F1] border-[#818CF8]/60 shadow-[0_0_12px_rgba(99,102,241,0.35)]"
                      : val >= 30
                        ? "bg-[#6366F1]/65 border-[#6366F1]/40"
                        : val >= 18
                          ? "bg-[#6366F1]/32 border-[#6366F1]/20"
                          : "bg-[var(--bg-subtle)] border-[var(--border-default)]";
                  return (
                    <button
                      key={`${shift.key}-${dayMeta.en}`}
                      type="button"
                      onMouseEnter={() =>
                        setHoveredHeat({
                          shiftFa: shift.fa,
                          shiftEn: shift.en,
                          dayFa: dayMeta.fullFa,
                          dayEn: dayMeta.fullEn,
                          count: val,
                        })
                      }
                      onMouseLeave={() => setHoveredHeat(null)}
                      aria-label={`${isFa ? dayMeta.fullFa : dayMeta.fullEn} ${isFa ? shift.fa : shift.en}: ${val}`}
                      className={`h-8 cursor-pointer rounded-lg border transition-transform hover:scale-105 ${intensity}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>{t("کم‌ترافیک", "Low load")}</span>
            <div className="flex items-center gap-1">
              <span className="h-3 w-4 rounded border border-[var(--border-default)] bg-[var(--bg-subtle)]" />
              <span className="h-3 w-4 rounded bg-[#6366F1]/35" />
              <span className="h-3 w-4 rounded bg-[#6366F1]/65" />
              <span className="h-3 w-4 rounded bg-[#6366F1]" />
            </div>
            <span>{t("ساعت اوج", "Peak")}</span>
          </div>
        </Card>

        {/* Box 3: First Response Time vs SLA Threshold Bars */}
        <Card elevated className="flex flex-col justify-between p-5 lg:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                {t("سرعت پاسخ در برابر سقف SLA", "FRT vs. 60s SLA Cap")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {t("خط‌چین سبز = سقف مجاز ۶۰ ثانیه", "Dashed emerald line = 60s cap")}
              </p>
            </div>
            <Badge tone="success">{t("۶۰ ثانیه", "60s Cap")}</Badge>
          </div>

          <div className="relative mt-5 pt-3">
            <div
              style={{ bottom: `calc(${slaLinePct}% * 0.72 + 26px)` }}
              className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
            >
              <div className="w-full border-t border-dashed border-emerald-400/65" />
            </div>

            <div className="grid grid-cols-7 items-end gap-1.5">
              {dataset.points.map((item, idx) => {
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
                        "rounded px-1 py-0.5 text-[10px] font-semibold tabular-nums transition-colors",
                        active
                          ? "bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]"
                          : "text-[var(--text-secondary)]",
                      ].join(" ")}
                    >
                      {t(`${fmt(item.avgFrtSec)}ث`, `${item.avgFrtSec}s`)}
                    </span>

                    <div className="relative flex h-36 w-full max-w-[32px] items-end rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/80 p-0.5">
                      <div
                        style={{ height: `${pct}%` }}
                        className={[
                          "w-full rounded-lg bg-gradient-to-t from-[#4F46E5] via-[#6366F1] to-[#22D3EE] transition-all duration-300",
                          active ? "brightness-115 shadow-[0_0_16px_rgba(99,102,241,0.45)]" : "",
                        ].join(" ")}
                      />
                    </div>

                    <span className="max-w-full truncate text-[10px] font-medium text-[var(--text-muted)] group-hover:text-[var(--text-primary)]">
                      {isFa ? item.labelFa.slice(0, 4) : item.labelEn}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      </div>

      {/* Row 4: CSAT 5★ Breakdown (5 cols) + Top Specialists & Live Capacity (7 cols) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* CSAT Rating Breakdown */}
        <Card elevated className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                {t("توزیع امتیاز رضایت مشتریان (CSAT)", "Customer Satisfaction Breakdown")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {t("بر اساس ۲۰۰ نظرسنجی پایان گفتگو", "Based on 200 post-chat ratings")}
              </p>
            </div>
            <Badge tone="warning">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {fmtDec(4.92)}
            </Badge>
          </div>

          <div className="mt-5 space-y-3">
            {CSAT_DISTRIBUTION.map((row) => (
              <div key={row.stars} className="flex items-center gap-3 text-xs">
                <span className="flex w-11 shrink-0 items-center gap-1 font-semibold tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  <span>{fmt(row.stars)}</span>
                </span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    style={{ width: `${row.percent}%` }}
                    className="h-full rounded-full bg-gradient-to-l from-amber-400 to-amber-500"
                  />
                </div>
                <span className="w-16 shrink-0 text-end tabular-nums">
                  <strong className="font-bold text-[var(--text-primary)]">
                    {fmt(row.percent)}
                    {isFa ? "٪" : "%"}
                  </strong>{" "}
                  <span className="text-[10px] text-[var(--text-muted)]">({fmt(row.count)})</span>
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* Top Specialists Leaderboard + Live Concurrent Load */}
        <Card elevated className="p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                {t("عملکرد و ظرفیت لحظه‌ای کارشناسان", "Specialists Leaderboard & Live Load")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {t(
                  "تعداد گفتگوهای حل‌شده، ظرفیت هم‌زمان فعلی و میانگین پاسخ هر کارشناس.",
                  "Resolved throughput, concurrent seat capacity, and average response speed.",
                )}
              </p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => onNavigateTab("team")}>
              {t("مدیریت تیم", "Manage Team")}
            </Button>
          </div>

          <div className="space-y-2.5">
            {SPECIALIST_LEADERBOARD.map((agent) => {
              const loadPct = Math.round((agent.activeLoad / agent.maxLoad) * 100);
              return (
                <div
                  key={agent.nameEn}
                  className="grid items-center gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)]/65 px-3.5 py-2.5 text-xs sm:grid-cols-12"
                >
                  <div className="flex min-w-0 items-center gap-2.5 sm:col-span-4">
                    <Avatar
                      name={isFa ? agent.nameFa : agent.nameEn}
                      size="sm"
                      status={agent.online ? "online" : "offline"}
                    />
                    <div className="min-w-0">
                      <p className="truncate font-bold">{isFa ? agent.nameFa : agent.nameEn}</p>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {isFa ? agent.roleFa : agent.roleEn} •{" "}
                        {t(`${fmt(agent.resolved)} حل‌شده`, `${agent.resolved} resolved`)}
                      </p>
                    </div>
                  </div>

                  {/* Concurrent Capacity Bar */}
                  <div className="space-y-1 sm:col-span-4">
                    <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)] tabular-nums">
                      <span>{t("ظرفیت هم‌زمان", "Live Load")}</span>
                      <span className="font-semibold text-[var(--text-secondary)]">
                        {fmt(agent.activeLoad)} / {fmt(agent.maxLoad)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]">
                      <div
                        style={{ width: `${loadPct}%` }}
                        className="h-full rounded-full bg-gradient-to-l from-[#22D3EE] to-[#6366F1]"
                      />
                    </div>
                  </div>

                  {/* FRT & CSAT */}
                  <div className="flex items-center justify-end gap-2 tabular-nums sm:col-span-4">
                    <Badge tone="info">{t(`${fmt(agent.frtSec)} ثانیه`, `${agent.frtSec}s`)}</Badge>
                    <span className="inline-flex items-center gap-0.5 font-bold text-amber-400">
                      <Star className="h-3.5 w-3.5 fill-amber-400" />
                      {fmtDec(agent.csat)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
