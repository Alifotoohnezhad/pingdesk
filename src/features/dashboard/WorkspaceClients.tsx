"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  Check,
  CheckCheck,
  Clock,
  Copy,
  CreditCard,
  Globe,
  Inbox,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Sun,
  Terminal,
  Trash2,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge, Breadcrumb, Card, Progress } from "@/components/ui/DataDisplay";
import { Input, Switch } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Overlays";
import { hasWorkspacePermission, type TenantRole } from "@/config/permissions";
import { localizeApiError } from "@/lib/errors/localize-api-error";
import type {
  AnalyticsServerData,
  BillingServerData,
  DiagnosticsServerData,
  NotificationServerItem,
  WorkspaceListItem,
  WorkspaceOverviewServerData,
  WorkspaceSiteItem,
} from "@/lib/data/server-loaders";

interface ApiEnvelope<T> {
  readonly success?: boolean;
  readonly data?: T;
  readonly error?: { readonly code?: string; readonly message?: string };
}

export function WorkspaceOverviewClient({
  data,
  analytics,
}: {
  readonly data: WorkspaceOverviewServerData;
  readonly analytics?: AnalyticsServerData;
}) {
  const { locale, t } = useApp();
  const isFa = locale === "fa";
  const { workspaceSlug, defaultSiteId } = data;
  const fmt = (n: number) => (isFa ? n.toLocaleString("fa-IR") : n.toLocaleString("en-US"));

  const totalChats = analytics?.available
    ? analytics.totalConversations
    : data.activeConversationsCount;
  const openChats = analytics?.available
    ? analytics.openConversations
    : data.openConversationsCount;
  const pendingChats = analytics?.available ? analytics.pendingConversations : 0;
  const resolvedChats = analytics?.available ? analytics.resolvedConversations : 0;
  const resolutionPct = totalChats > 0 ? Math.round((resolvedChats / totalChats) * 100) : 0;
  const avgFrtSec = analytics?.available
    ? analytics.avgFirstResponseSeconds
    : data.avgFirstResponseSeconds;
  const gaugeRadius = 74;
  const gaugeArcLen = Math.PI * gaugeRadius;
  const gaugeFilled = (resolutionPct / 100) * gaugeArcLen;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="primary" dot>
              {t(`فضای کاری: ${workspaceSlug}`, `Workspace: ${workspaceSlug}`)}
            </Badge>
            {analytics?.scope ? (
              <Badge tone="info">
                {analytics.scope === "SITE"
                  ? t("دامنه کل سایت", "Site Scope")
                  : t("دامنه گفتگوهای من", "Self Scope")}
              </Badge>
            ) : null}
          </div>
          <h1 className="mt-2 text-2xl font-extrabold">
            {t("داشبورد نمای کلی و تحلیل عملکرد", "Command Center & SLA Analytics")}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t(
              "نمای یکپارچه آمار واقعی گفتگوها، سرعت پاسخ‌گویی، رضایت مشتریان و دسترسی فوری به ابزارهای پشتیبانی.",
              "Unified live overview of conversations, response speed, customer satisfaction, and site operations.",
            )}
          </p>
        </div>
        {defaultSiteId ? (
          <Link
            href={`/w/${workspaceSlug}/s/${defaultSiteId}/inbox`}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-bg)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--primary-hover)]"
          >
            <Inbox className="h-4 w-4" />
            {t("ورود به صندوق گفتگو", "Open Live Inbox")}
          </Link>
        ) : (
          <Link
            href={`/w/${workspaceSlug}/sites`}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-bg)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--primary-hover)]"
          >
            <Plus className="h-4 w-4" />
            {t("افزودن اولین سایت", "Add First Site")}
          </Link>
        )}
      </div>

      {!data.hasRealData ? (
        <Card elevated className="p-6 text-xs text-[var(--text-muted)]">
          {t(
            "داده‌ای برای این فضای کاری در دسترس نیست. مطمئن شوید با حساب مجاز وارد شده‌اید.",
            "No live workspace data available. Ensure you are signed in with an active workspace membership.",
          )}
        </Card>
      ) : (
        <>
          {/* 4 Real KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: t("کل گفتگوها", "Total Conversations"),
                value: fmt(totalChats),
                sub: t(
                  `باز: ${fmt(openChats)} • در انتظار: ${fmt(pendingChats)}`,
                  `Open: ${openChats} • Pending: ${pendingChats}`,
                ),
                icon: Inbox,
              },
              {
                label: t("میانگین اولین پاسخ (FRT)", "Avg. First Response"),
                value: avgFrtSec !== null ? t(`${fmt(avgFrtSec)} ثانیه`, `${avgFrtSec}s`) : "—",
                sub: t("سقف هدف SLA: ۶۰ ثانیه", "SLA target: 60s"),
                icon: Clock,
              },
              {
                label: t("رضایت مشتریان (CSAT)", "Customer CSAT"),
                value:
                  analytics?.avgCsat !== null && analytics?.avgCsat !== undefined
                    ? isFa
                      ? analytics.avgCsat.toLocaleString("fa-IR", { maximumFractionDigits: 2 })
                      : analytics.avgCsat.toFixed(2)
                    : data.csatPercent !== null
                      ? `${fmt(data.csatPercent)}${isFa ? "٪" : "%"}`
                      : "—",
                sub: analytics?.available
                  ? t(
                      `${fmt(analytics.csatCount)} امتیاز ثبت‌شده`,
                      `${analytics.csatCount} ratings`,
                    )
                  : t("بر اساس نظرسنجی‌ها", "Based on ratings"),
                icon: BarChart3,
              },
              {
                label: t("دپارتمان‌های فعال", "Active Departments"),
                value: fmt(data.activeDepartmentsCount),
                sub:
                  data.widgetVersion > 0
                    ? t(`نسخه ویجت: v${fmt(data.widgetVersion)}`, `Widget: v${data.widgetVersion}`)
                    : t("ویجت منتشرنشده", "Widget draft"),
                icon: ShieldCheck,
              },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <Card key={s.label} elevated className="p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--text-muted)]">{s.label}</span>
                    <Icon className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                  </div>
                  <p className="mt-3 text-2xl font-extrabold tabular-nums">{s.value}</p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">{s.sub}</p>
                </Card>
              );
            })}
          </div>

          {/* Unified Real-Data Analytics Bento Row */}
          <div className="grid gap-5 lg:grid-cols-12">
            <Card elevated className="space-y-4 p-5 sm:p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold sm:text-base">
                    {t(
                      "توزیع وضعیت گفتگوها (داده زنده دیتابیس)",
                      "Live Conversation Status Breakdown",
                    )}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {t(
                      "نسبت گفتگوهای باز، در انتظار و حل‌شده در سایت فعال شما.",
                      "Real-time proportion of open, pending, and resolved conversations.",
                    )}
                  </p>
                </div>
                <Badge tone="neutral">{t(`${fmt(totalChats)} کل`, `${totalChats} total`)}</Badge>
              </div>
              <div className="space-y-3.5">
                {[
                  {
                    label: t("گفتگوهای باز", "Open"),
                    count: openChats,
                    color: "bg-[#6366F1]",
                  },
                  {
                    label: t("در انتظار پاسخ", "Pending"),
                    count: pendingChats,
                    color: "bg-amber-400",
                  },
                  {
                    label: t("حل‌شده", "Resolved"),
                    count: resolvedChats,
                    color: "bg-emerald-500",
                  },
                ].map((row) => {
                  const pct = totalChats > 0 ? Math.round((row.count / totalChats) * 100) : 0;
                  return (
                    <div key={row.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="font-medium text-[var(--text-secondary)]">
                          {row.label}
                        </span>
                        <span className="font-bold">
                          {fmt(row.count)}{" "}
                          <span className="font-normal text-[var(--text-muted)]">
                            ({fmt(pct)}
                            {isFa ? "٪" : "%"})
                          </span>
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full transition-all duration-300 ${row.color}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card
              elevated
              className="flex flex-col items-center justify-between gap-4 p-5 sm:p-6 lg:col-span-5"
            >
              <div className="w-full text-start">
                <h2 className="text-sm font-bold sm:text-base">
                  {t("نرخ حل‌وفصل و سلامت صف", "Resolution & Queue Health")}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {t(
                    "محاسبه‌شده مستقیم از دیتابیس سایت فعال",
                    "Computed live from active site data",
                  )}
                </p>
              </div>
              <svg viewBox="0 0 200 116" className="h-28 w-52 select-none">
                <defs>
                  <linearGradient id="pdRealGauge" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#6366F1" />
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
                  stroke="url(#pdRealGauge)"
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
                  {fmt(resolutionPct)}
                  {isFa ? "٪" : "%"}
                </text>
                <text
                  x="100"
                  y="102"
                  textAnchor="middle"
                  className="fill-[var(--text-muted)] text-[11px]"
                >
                  {t("نرخ حل‌وفصل گفتگوها", "Resolution Rate")}
                </text>
              </svg>
              <div className="grid w-full grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2">
                  <p className="font-extrabold text-[var(--primary-soft-fg)] tabular-nums">
                    {fmt(openChats)}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)]">{t("باز", "Open")}</p>
                </div>
                <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2">
                  <p className="font-extrabold text-amber-400 tabular-nums">{fmt(pendingChats)}</p>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    {t("در انتظار", "Pending")}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2">
                  <p className="font-extrabold text-emerald-400 tabular-nums">
                    {fmt(resolvedChats)}
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)]">{t("حل‌شده", "Resolved")}</p>
                </div>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

export function WorkspaceSitesClient({
  workspaceId,
  workspaceSlug,
  workspaceRole,
  initialSites,
}: {
  readonly workspaceId: string | null;
  readonly workspaceSlug: string;
  readonly workspaceRole: TenantRole | null;
  readonly initialSites: readonly WorkspaceSiteItem[];
}) {
  const { locale, t, pushToast } = useApp();
  const [sites, setSites] = useState<readonly WorkspaceSiteItem[]>(initialSites);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [creating, setCreating] = useState(false);
  const [busySiteId, setBusySiteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canCreateSite = workspaceRole
    ? hasWorkspacePermission(workspaceRole, "site:create")
    : false;
  const canManageSite = workspaceRole
    ? hasWorkspacePermission(workspaceRole, "site:archive")
    : false;

  const refreshSites = async () => {
    if (!workspaceId) return;
    const res = await fetch(`/api/v1/sites?workspaceId=${encodeURIComponent(workspaceId)}`, {
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as ApiEnvelope<
      Array<{
        id: string;
        name: string;
        site_key: string;
        status: "ACTIVE" | "PAUSED" | "ARCHIVED";
        site_domains?: Array<{ hostname: string; allow_subdomains: boolean }>;
      }>
    >;
    if (res.ok && json.success && Array.isArray(json.data)) {
      setSites(
        json.data.map((r) => ({
          id: r.id,
          name: r.name,
          key: r.site_key,
          status: r.status,
          domains: (r.site_domains ?? []).map((d) => ({
            hostname: d.hostname,
            allowSubdomains: d.allow_subdomains,
          })),
        })),
      );
    }
  };

  const handleCreateSite = async () => {
    if (!workspaceId || !name.trim() || !canCreateSite) return;
    setCreating(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          name: name.trim(),
          ...(domain.trim() ? { hostname: domain.trim() } : {}),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<{
        id: string;
        site_key: string;
      }>;
      if (!res.ok || !json.success || !json.data) {
        const msg = localizeApiError(json.error, locale, {
          fa: "ساخت سایت جدید ناموفق بود.",
          en: "Failed to create site.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }

      setName("");
      setDomain("");
      setOpen(false);
      await refreshSites();
      pushToast({
        title: t("سایت جدید با کلید سروری اختصاصی ایجاد شد", "Site created with server Site Key"),
        variant: "success",
      });
    } catch {
      const msg = t("خطای شبکه هنگام ساخت سایت.", "Network error creating site.");
      setErrorMsg(msg);
      pushToast({ title: msg, variant: "danger" });
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (site: WorkspaceSiteItem) => {
    if (!workspaceId || !canManageSite) return;
    const nextStatus = site.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    setBusySiteId(site.id);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/sites", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "status",
          workspaceId,
          siteId: site.id,
          status: nextStatus,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<unknown>;
      if (!res.ok || !json.success) {
        const msg = localizeApiError(json.error, locale, {
          fa: "تغییر وضعیت سایت ناموفق بود.",
          en: "Failed to change site status.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }
      await refreshSites();
      pushToast({
        title:
          nextStatus === "ACTIVE"
            ? t("سایت مجدداً فعال شد", "Site activated")
            : t("سایت متوقف (PAUSED) شد", "Site paused"),
        variant: "success",
      });
    } catch {
      pushToast({ title: t("خطای شبکه", "Network error"), variant: "danger" });
    } finally {
      setBusySiteId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: t("سایت‌ها", "Sites") },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">
            {t("مدیریت وب‌سایت‌ها و کلیدها", "Websites & Site Keys")}
          </h1>
        </div>
        {canCreateSite ? (
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setOpen(true)}
          >
            {t("افزودن سایت جدید", "Add New Site")}
          </Button>
        ) : null}
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]"
        >
          {errorMsg}
        </div>
      ) : null}

      {sites.length === 0 ? (
        <Card elevated className="p-8 text-center text-xs text-[var(--text-muted)]">
          {t("هنوز سایتی در این فضای کاری ثبت نشده است.", "No sites found in this workspace yet.")}
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sites.map((s) => (
            <Card key={s.id} elevated className="space-y-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">{s.name}</h2>
                  <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">{s.key}</p>
                </div>
                <Badge tone={s.status === "ACTIVE" ? "success" : "warning"}>
                  {s.status === "ACTIVE"
                    ? t("فعال", "ACTIVE")
                    : s.status === "PAUSED"
                      ? t("متوقف", "PAUSED")
                      : t("آرشیوشده", "ARCHIVED")}
                </Badge>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {s.domains.length === 0 ? (
                  <span className="text-xs text-[var(--text-muted)]">
                    {t("هنوز دامنه مجازی ثبت نشده", "No allowed domains registered")}
                  </span>
                ) : (
                  s.domains.map((d) => (
                    <Badge key={d.hostname} tone="neutral">
                      <Globe className="h-3 w-3" />
                      {d.allowSubdomains ? `*.${d.hostname}` : d.hostname}
                    </Badge>
                  ))
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-default)] pt-3">
                <Link href={`/w/${workspaceSlug}/s/${s.id}/inbox`}>
                  <Button size="sm" variant="primary">
                    {t("صندوق گفتگو", "Inbox")}
                  </Button>
                </Link>
                <Link href={`/w/${workspaceSlug}/s/${s.id}/diagnostics`}>
                  <Button size="sm" variant="secondary">
                    {t("کد نصب و دامنه‌ها", "Embed & Domains")}
                  </Button>
                </Link>
                {canManageSite && s.status !== "ARCHIVED" ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busySiteId === s.id}
                    leftIcon={
                      s.status === "ACTIVE" ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )
                    }
                    onClick={() => void handleToggleStatus(s)}
                  >
                    {s.status === "ACTIVE"
                      ? t("توقف (Pause)", "Pause")
                      : t("فعال‌سازی", "Activate")}
                  </Button>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t("افزودن وب‌سایت جدید", "Add New Website")}
      >
        <div className="space-y-4">
          <Input
            label={t("نام سایت", "Site Name")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("مثلاً: فروشگاه اصلی", "e.g. Main Storefront")}
          />
          <Input
            label={t("دامنه مجاز (اختیاری)", "Allowed Domain (Optional)")}
            dir="ltr"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="shop.example.com"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t("انصراف", "Cancel")}
            </Button>
            <Button
              variant="primary"
              loading={creating}
              disabled={!name.trim()}
              onClick={() => void handleCreateSite()}
            >
              {t("ساخت سایت", "Create Site")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function WorkspacesListClient({
  workspaceSlug,
  initialWorkspaces,
}: {
  readonly workspaceSlug: string;
  readonly initialWorkspaces: readonly WorkspaceListItem[];
}) {
  const router = useRouter();
  const { locale, t } = useApp();
  const fmt = (n: number) =>
    locale === "fa" ? n.toLocaleString("fa-IR") : n.toLocaleString("en-US");
  const roleLabel = (role: string) => {
    if (locale !== "fa") return role;
    const map: Record<string, string> = {
      OWNER: "مالک",
      ADMIN: "مدیر",
      SUPERVISOR: "سرپرست",
      AGENT: "پشتیبان",
      VIEWER: "مشاهده‌گر",
    };
    return map[role] ?? role;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: t("فضاهای کاری", "Workspaces") },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">
            {t("فضاهای کاری شما", "Your Workspaces")}
          </h1>
        </div>
        <Button
          variant="primary"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => router.push("/onboarding?mode=new")}
        >
          {t("ساخت فضای کاری جدید", "Create Workspace")}
        </Button>
      </div>

      {initialWorkspaces.length === 0 ? (
        <Card elevated className="p-8 text-center text-xs text-[var(--text-muted)]">
          {t("هنوز عضو هیچ فضای کاری نیستید.", "You do not belong to any active workspaces yet.")}
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {initialWorkspaces.map((ws) => (
            <Link key={ws.id} href={`/w/${ws.slug}`}>
              <Card
                elevated
                className="space-y-2 p-5 transition-all hover:border-[var(--primary-border)]"
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm font-bold">
                    <Building2 className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                    {ws.name}
                  </span>
                  <Badge tone="primary">{roleLabel(ws.role)}</Badge>
                </div>
                <p className="font-mono text-xs text-[var(--text-muted)]">/{ws.slug}</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {t(`${fmt(ws.sitesCount)} وب‌سایت`, `${ws.sitesCount} site(s)`)}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function WorkspaceNotificationsClient({
  workspaceSlug,
  initialItems,
}: {
  readonly workspaceSlug: string;
  readonly initialItems: readonly NotificationServerItem[];
}) {
  const { locale, t, pushToast } = useApp();
  const [items, setItems] = useState<readonly NotificationServerItem[]>(initialItems);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const reload = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/notifications", { cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<
        Array<{
          id: string;
          event_type: string;
          title: string;
          body: string;
          link_path: string | null;
          read_at: string | null;
          created_at: string;
        }>
      >;
      if (!res.ok || !json.success || !Array.isArray(json.data)) {
        setErrorMsg(
          localizeApiError(json.error, locale, {
            fa: "بارگذاری اعلان‌ها ناموفق بود.",
            en: "Failed to load notifications.",
          }),
        );
        return;
      }
      setItems(
        json.data.map((n) => ({
          id: n.id,
          eventType: n.event_type,
          title: n.title,
          body: n.body,
          linkPath: n.link_path,
          readAt: n.read_at,
          createdAt: n.created_at,
        })),
      );
    } catch {
      setErrorMsg(t("خطای شبکه هنگام دریافت اعلان‌ها.", "Network error loading notifications."));
    } finally {
      setBusy(false);
    }
  };

  const markRead = async (ids: readonly string[]) => {
    if (ids.length === 0) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationIds: ids }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<unknown>;
      if (!res.ok || !json.success) {
        const msg = localizeApiError(json.error, locale, {
          fa: "ثبت وضعیت خوانده‌شده ناموفق بود.",
          en: "Failed to mark as read.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }
      await reload();
    } catch {
      pushToast({ title: t("خطای شبکه", "Network error"), variant: "danger" });
    } finally {
      setBusy(false);
    }
  };

  const unreadIds = items.filter((n) => !n.readAt).map((n) => n.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: t("اعلان‌ها", "Notifications") },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">
            {t("مرکز اعلان‌ها", "Notification Center")}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            loading={busy}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void reload()}
          >
            {t("بروزرسانی", "Refresh")}
          </Button>
          {unreadIds.length > 0 ? (
            <Button
              size="sm"
              variant="primary"
              loading={busy}
              leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
              onClick={() => void markRead(unreadIds)}
            >
              {t("خواندن همه", "Mark All Read")}
            </Button>
          ) : null}
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]"
        >
          {errorMsg}
        </div>
      ) : null}

      <Card elevated className="divide-y divide-[var(--border-default)]">
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-10 text-center text-xs text-[var(--text-muted)]">
            <Bell className="h-6 w-6 opacity-40" />
            {t("اعلان جدیدی ثبت نشده است.", "No notifications yet.")}
          </div>
        ) : (
          items.map((n) => (
            <div key={n.id} className="flex items-start justify-between gap-4 p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold">{n.title}</p>
                  {!n.readAt ? <Badge tone="primary">{t("جدید", "Unread")}</Badge> : null}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{n.body}</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {new Date(n.createdAt).toLocaleString(locale === "fa" ? "fa-IR" : "en-US")}
                </p>
              </div>
              {!n.readAt ? (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void markRead([n.id])}
                >
                  <Check className="h-3.5 w-3.5" />
                </Button>
              ) : null}
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

export function WorkspaceBillingClient({
  workspaceSlug,
  billing,
}: {
  readonly workspaceSlug: string;
  readonly billing: BillingServerData;
}) {
  const { t } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: workspaceSlug, href: `/w/${workspaceSlug}` },
            { label: t("اشتراک و سهمیه", "Billing & Quotas") },
          ]}
        />
        <h1 className="mt-2 text-2xl font-extrabold">
          {t("وضعیت اشتراک و مصرف واقعی", "Subscription & Live Usage")}
        </h1>
      </div>

      {!billing.available ? (
        <Card elevated className="flex items-center gap-3 p-6 text-xs text-[var(--text-muted)]">
          <CreditCard className="h-5 w-5 shrink-0 opacity-60" />
          <span>
            {t(
              "اطلاعات اشتراک و Billing برای این فضای کاری هنوز در دسترس نیست.",
              "Billing and subscription data is not available for this workspace yet.",
            )}
          </span>
        </Card>
      ) : (
        <Card elevated className="space-y-5 p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">
              {t(`پلن فعال: ${billing.planCode}`, `Active Plan: ${billing.planCode}`)}
            </span>
            <Badge tone="success">{billing.status}</Badge>
          </div>

          <div className="space-y-4">
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span>{t("سایت‌ها", "Sites")}</span>
                <span>
                  {billing.sitesUsed} / {billing.sitesLimit ?? "—"}
                </span>
              </div>
              {billing.sitesLimit ? (
                <Progress
                  value={Math.min(100, Math.round((billing.sitesUsed / billing.sitesLimit) * 100))}
                />
              ) : null}
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span>{t("اعضای فعال", "Active Members")}</span>
                <span>
                  {billing.agentsUsed} / {billing.agentsLimit ?? "—"}
                </span>
              </div>
              {billing.agentsLimit ? (
                <Progress
                  value={Math.min(
                    100,
                    Math.round((billing.agentsUsed / billing.agentsLimit) * 100),
                  )}
                />
              ) : null}
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span>{t("گفتگوها", "Conversations")}</span>
                <span>
                  {billing.monthlyChatsUsed} / {billing.monthlyChatsLimit ?? "—"}
                </span>
              </div>
              {billing.monthlyChatsLimit ? (
                <Progress
                  value={Math.min(
                    100,
                    Math.round((billing.monthlyChatsUsed / billing.monthlyChatsLimit) * 100),
                  )}
                />
              ) : null}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

export function SiteAnalyticsClient({
  workspaceId,
  workspaceSlug,
  siteId,
  analytics: initialAnalytics,
}: {
  readonly workspaceId: string | null;
  readonly workspaceSlug: string;
  readonly siteId: string;
  readonly analytics: AnalyticsServerData;
}) {
  const { locale, t } = useApp();
  const [analytics, setAnalytics] = useState<AnalyticsServerData>(initialAnalytics);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fmt = (n: number) =>
    locale === "fa" ? n.toLocaleString("fa-IR") : n.toLocaleString("en-US");

  const handleRefresh = async () => {
    if (!workspaceId) return;
    setRefreshing(true);
    setErrorMsg(null);
    try {
      const sp = new URLSearchParams({ workspaceId, siteId });
      const res = await fetch(`/api/v1/analytics?${sp.toString()}`, { cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<
        Omit<AnalyticsServerData, "available">
      >;
      if (!res.ok || !json.success || !json.data) {
        setErrorMsg(
          localizeApiError(json.error, locale, {
            fa: "بروزرسانی آمار ناموفق بود.",
            en: "Failed to refresh analytics.",
          }),
        );
        return;
      }
      setAnalytics({ ...json.data, available: true });
    } catch {
      setErrorMsg(t("خطای شبکه هنگام دریافت آمار.", "Network error refreshing analytics."));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: t("آمار و عملکرد", "Analytics") },
            ]}
          />
          <div className="mt-2 flex items-center gap-2">
            <h1 className="text-2xl font-extrabold">
              {t("گزارش عملکرد پشتیبانی", "Support Analytics")}
            </h1>
            {analytics.scope ? (
              <Badge tone="primary">
                {analytics.scope === "SITE"
                  ? t("دامنه کل سایت (SITE)", "Scope: SITE")
                  : t("دامنه گفتگوهای من (SELF)", "Scope: SELF")}
              </Badge>
            ) : null}
          </div>
        </div>
        <Button
          size="sm"
          variant="secondary"
          loading={refreshing}
          disabled={!workspaceId}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={() => void handleRefresh()}
        >
          {t("بروزرسانی آمار", "Refresh Analytics")}
        </Button>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger-fg)]"
        >
          {errorMsg}
        </div>
      ) : null}

      {!analytics.available ? (
        <Card elevated className="p-8 text-center text-xs text-[var(--text-muted)]">
          {t(
            "آمار تجمیعی برای این سایت در دسترس نیست (سایت غیرفعال یا فاقد دسترسی).",
            "Aggregate analytics are currently unavailable for this site.",
          )}
        </Card>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card elevated className="p-5">
              <p className="text-xs text-[var(--text-muted)]">
                {t("کل گفتگوها", "Total Conversations")}
              </p>
              <p className="mt-2 text-2xl font-extrabold tabular-nums">
                {fmt(analytics.totalConversations)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {t(
                  `باز: ${fmt(analytics.openConversations)} • در انتظار: ${fmt(analytics.pendingConversations)} • حل‌شده: ${fmt(analytics.resolvedConversations)}`,
                  `Open: ${analytics.openConversations} • Pending: ${analytics.pendingConversations} • Resolved: ${analytics.resolvedConversations}`,
                )}
              </p>
            </Card>

            <Card elevated className="p-5">
              <p className="text-xs text-[var(--text-muted)]">
                {t("میانگین اولین پاسخ", "Avg. First Response")}
              </p>
              <p className="mt-2 text-2xl font-extrabold tabular-nums">
                {t(
                  `${fmt(analytics.avgFirstResponseSeconds)} ثانیه`,
                  `${analytics.avgFirstResponseSeconds}s`,
                )}
              </p>
            </Card>

            <Card elevated className="p-5">
              <p className="text-xs text-[var(--text-muted)]">
                {t("میانگین رضایت (CSAT)", "Avg. CSAT")}
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-2xl font-extrabold tabular-nums">
                <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                {analytics.avgCsat !== null
                  ? locale === "fa"
                    ? analytics.avgCsat.toLocaleString("fa-IR", { maximumFractionDigits: 2 })
                    : analytics.avgCsat.toFixed(2)
                  : "—"}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {t(`${fmt(analytics.csatCount)} رأی ثبت‌شده`, `${analytics.csatCount} rating(s)`)}
              </p>
            </Card>

            <Card elevated className="p-5">
              <p className="text-xs text-[var(--text-muted)]">
                {t("نرخ حل‌وفصل", "Resolution Rate")}
              </p>
              <p className="mt-2 text-2xl font-extrabold tabular-nums">
                {analytics.totalConversations > 0
                  ? `${fmt(Math.round((analytics.resolvedConversations / analytics.totalConversations) * 100))}${locale === "fa" ? "٪" : "%"}`
                  : "—"}
              </p>
            </Card>
          </div>

          <Card elevated className="space-y-4 p-5">
            <h2 className="text-sm font-bold">
              {t("توزیع وضعیت گفتگوها (داده واقعی دیتابیس)", "Conversation Status Distribution")}
            </h2>
            <div className="space-y-3">
              {[
                {
                  label: t("گفتگوهای باز", "Open"),
                  count: analytics.openConversations,
                  color: "bg-[#6366F1]",
                },
                {
                  label: t("در انتظار پاسخ", "Pending"),
                  count: analytics.pendingConversations,
                  color: "bg-amber-400",
                },
                {
                  label: t("حل‌شده", "Resolved"),
                  count: analytics.resolvedConversations,
                  color: "bg-emerald-500",
                },
              ].map((row) => {
                const pct =
                  analytics.totalConversations > 0
                    ? Math.round((row.count / analytics.totalConversations) * 100)
                    : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-medium text-[var(--text-secondary)]">{row.label}</span>
                      <span className="font-bold">
                        {fmt(row.count)}{" "}
                        <span className="font-normal text-[var(--text-muted)]">
                          ({fmt(pct)}
                          {locale === "fa" ? "٪" : "%"})
                        </span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${row.color}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

export function SiteDiagnosticsClient({
  workspaceSlug,
  diagnostics,
}: {
  readonly workspaceSlug: string;
  readonly diagnostics: DiagnosticsServerData;
}) {
  const { locale, t, pushToast } = useApp();
  const [domains, setDomains] = useState(diagnostics.allowedDomains);
  const [newHost, setNewHost] = useState("");
  const [allowSubdomains, setAllowSubdomains] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const snippet = diagnostics.siteKey
    ? `<script src="${diagnostics.hostUrl}/widget.js" data-site="${diagnostics.siteKey}" async></script>`
    : null;

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diagnostics.workspaceId || !newHost.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/sites", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_domain",
          workspaceId: diagnostics.workspaceId,
          siteId: diagnostics.siteId,
          hostname: newHost.trim(),
          allowSubdomains,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<{
        hostname: string;
        allow_subdomains: boolean;
      }>;
      if (!res.ok || !json.success || !json.data) {
        const msg = localizeApiError(json.error, locale, {
          fa: "ثبت دامنه ناموفق بود.",
          en: "Failed to add domain.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }
      const added = json.data;
      setDomains((prev) => [
        ...prev.filter((d) => d.hostname !== added.hostname),
        { hostname: added.hostname, allowSubdomains: added.allow_subdomains },
      ]);
      setNewHost("");
      pushToast({
        title: t("دامنه مجاز در دیتابیس و CSP ثبت شد", "Allowed domain saved and active in CSP"),
        variant: "success",
      });
    } catch {
      pushToast({ title: t("خطای شبکه", "Network error"), variant: "danger" });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveDomain = async (hostname: string) => {
    if (!diagnostics.workspaceId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/sites", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "remove_domain",
          workspaceId: diagnostics.workspaceId,
          siteId: diagnostics.siteId,
          hostname,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as ApiEnvelope<unknown>;
      if (!res.ok || !json.success) {
        const msg = localizeApiError(json.error, locale, {
          fa: "حذف دامنه ناموفق بود.",
          en: "Failed to remove domain.",
        });
        setErrorMsg(msg);
        pushToast({ title: msg, variant: "danger" });
        return;
      }
      setDomains((prev) => prev.filter((d) => d.hostname !== hostname));
      pushToast({
        title: t("دامنه حذف شد و فوراً از CSP برداشته شد", "Domain removed from CSP immediately"),
        variant: "info",
      });
    } catch {
      pushToast({ title: t("خطای شبکه", "Network error"), variant: "danger" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: workspaceSlug, href: `/w/${workspaceSlug}` },
            { label: t("کد نصب و دامنه‌های مجاز", "Embed & Allowed Domains") },
          ]}
        />
        <h1 className="mt-2 text-2xl font-extrabold">
          {t("کد نصب ویجت و مدیریت دامنه‌های مجاز (CSP)", "Widget Embed & CSP Allowed Domains")}
        </h1>
      </div>

      {!snippet ? (
        <Card elevated className="flex items-center gap-2 p-6 text-xs text-[var(--warning-fg)]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {t(
            "کلید سایت یافت نشد یا دسترسی شما به این سایت تایید نشده است.",
            "Site key unavailable or access denied.",
          )}
        </Card>
      ) : (
        <>
          <Card elevated className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-bold">
                <Terminal className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                {t("اسکریپت نصب ویجت", "Embed Script")}
              </span>
              <Button
                size="sm"
                variant="secondary"
                leftIcon={<Copy className="h-3.5 w-3.5" />}
                onClick={() => {
                  void navigator.clipboard.writeText(snippet);
                  pushToast({
                    title: t("کد نصب کپی شد", "Embed script copied"),
                    variant: "success",
                  });
                }}
              >
                {t("کپی کد", "Copy")}
              </Button>
            </div>
            <pre
              dir="ltr"
              className="overflow-x-auto rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3.5 font-mono text-xs text-[var(--text-primary)]"
            >
              {snippet}
            </pre>
          </Card>

          <Card elevated className="space-y-4 p-5">
            <h2 className="text-sm font-bold">
              {t(
                "دامنه‌های مجاز برای Embed (هدر CSP frame-ancestors)",
                "Allowed Embed Domains (CSP frame-ancestors)",
              )}
            </h2>

            {errorMsg ? (
              <div
                role="alert"
                className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger-fg)]"
              >
                {errorMsg}
              </div>
            ) : null}

            <form onSubmit={(e) => void handleAddDomain(e)} className="space-y-3">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[220px] flex-1">
                  <Input
                    label={t("دامنه جدید", "New Hostname")}
                    dir="ltr"
                    value={newHost}
                    onChange={(e) => setNewHost(e.target.value)}
                    placeholder="shop.example.com"
                  />
                </div>
                <Button type="submit" variant="primary" loading={busy} disabled={!newHost.trim()}>
                  {t("افزودن دامنه", "Add Domain")}
                </Button>
              </div>
              <Switch
                label={t("اجازه به زیردامنه‌ها (*.domain)", "Allow Subdomains (*.domain)")}
                checked={allowSubdomains}
                onChange={setAllowSubdomains}
              />
            </form>

            <div className="space-y-2 border-t border-[var(--border-default)] pt-3">
              {domains.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {t(
                    "هیچ دامنه‌ای ثبت نشده است. در محیط Production تا زمان ثبت دامنه، هدر frame-ancestors 'none' اعمال می‌شود.",
                    "No domains registered. In production, framing fails closed to frame-ancestors 'none' until at least one domain is registered.",
                  )}
                </p>
              ) : (
                domains.map((d) => (
                  <div
                    key={d.hostname}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs"
                  >
                    <span dir="ltr" className="font-mono">
                      {d.allowSubdomains ? `https://*.${d.hostname}` : `https://${d.hostname}`}
                    </span>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                      onClick={() => void handleRemoveDomain(d.hostname)}
                    >
                      {t("حذف", "Remove")}
                    </Button>
                  </div>
                ))
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

export function WorkspaceSettingsClient({
  workspaceSlug,
  userRole = null,
}: {
  readonly workspaceSlug: string;
  readonly userRole?: TenantRole | null;
}) {
  const { locale, theme, setLocale, setTheme, t } = useApp();
  const isFa = locale === "fa";
  const isAgentScoped = userRole === "AGENT" || userRole === "VIEWER";
  const canManageSites = userRole
    ? hasWorkspacePermission(userRole, "security:manage")
    : !isAgentScoped;
  const canViewBilling = userRole
    ? hasWorkspacePermission(userRole, "billing:read")
    : !isAgentScoped;

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: workspaceSlug, href: `/w/${workspaceSlug}` },
            {
              label: isAgentScoped
                ? t("تنظیمات شخصی", "Personal Settings")
                : t("تنظیمات", "Settings"),
            },
          ]}
        />
        <h1 className="mt-2 text-2xl font-extrabold">
          {isAgentScoped
            ? t("تنظیمات ظاهر، زبان و اعلان‌ها", "Appearance, Language & Alert Settings")
            : t("تنظیمات ظاهر، زبان و فضای کاری", "Appearance, Language & Workspace Settings")}
        </h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {t(
            "انتخاب حالت تیره/روشن، زبان رابط کاربری و ترجیحات اعلان‌ها. ویرایش پروفایل، شیفت کاری و امنیت حساب از آواتار پروفایل در هدر در دسترس است.",
            "Choose dark/light theme, interface language, and alert preferences. Edit profile, work schedule, and account security from the header avatar.",
          )}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card elevated className="space-y-4 p-6">
          <div>
            <h2 className="text-sm font-bold">{t("تم رابط کاربری", "Interface Theme")}</h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {t(
                "حالت تیره Obsidian (پیش‌فرض) یا حالت روشن را انتخاب کنید.",
                "Switch between Obsidian Dark (default) and Light mode.",
              )}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={[
                "cursor-pointer rounded-2xl border p-4 text-start transition-all",
                theme === "dark"
                  ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] ring-1 ring-[var(--primary-soft-border)]"
                  : "border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]",
              ].join(" ")}
            >
              <div className="mb-3 flex h-14 flex-col justify-between rounded-xl border border-white/10 bg-[#090B10] p-2">
                <span className="h-1.5 w-10 rounded bg-white/25" />
                <span className="h-2.5 w-14 rounded bg-[#6366F1]/75" />
              </div>
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5">
                  <Moon className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
                  {t("حالت تیره", "Dark Mode")}
                </span>
                {theme === "dark" ? (
                  <Check className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                ) : null}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={[
                "cursor-pointer rounded-2xl border p-4 text-start transition-all",
                theme === "light"
                  ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] ring-1 ring-[var(--primary-soft-border)]"
                  : "border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]",
              ].join(" ")}
            >
              <div className="mb-3 flex h-14 flex-col justify-between rounded-xl border border-slate-200 bg-white p-2">
                <span className="h-1.5 w-10 rounded bg-slate-300" />
                <span className="h-2.5 w-14 rounded bg-[#4F46E5]/80" />
              </div>
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5">
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  {t("حالت روشن", "Light Mode")}
                </span>
                {theme === "light" ? (
                  <Check className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                ) : null}
              </div>
            </button>
          </div>
        </Card>

        <Card elevated className="space-y-4 p-6">
          <div>
            <h2 className="text-sm font-bold">
              {t("زبان و جهت صفحه", "Language & Layout Direction")}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {t(
                "تغییر زبان کل رابط کاربری، نمودارها و جهت RTL/LTR.",
                "Switch language, numerals, and RTL/LTR direction across the panel.",
              )}
            </p>
          </div>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setLocale("fa")}
              className={[
                "flex w-full cursor-pointer items-center justify-between rounded-2xl border px-4 py-3 text-start transition-all",
                isFa
                  ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] ring-1 ring-[var(--primary-soft-border)]"
                  : "border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]",
              ].join(" ")}
            >
              <span className="flex items-center gap-2.5 text-xs font-bold">
                <Globe className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                فارسی (راست‌به‌چپ — RTL)
              </span>
              {isFa ? <Badge tone="primary">{t("فعال", "Active")}</Badge> : null}
            </button>
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={[
                "flex w-full cursor-pointer items-center justify-between rounded-2xl border px-4 py-3 text-start transition-all",
                !isFa
                  ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] ring-1 ring-[var(--primary-soft-border)]"
                  : "border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]",
              ].join(" ")}
            >
              <span className="flex items-center gap-2.5 text-xs font-bold">
                <Globe className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                English (Left-to-Right — LTR)
              </span>
              {!isFa ? <Badge tone="primary">{t("فعال", "Active")}</Badge> : null}
            </button>
          </div>
        </Card>
      </div>

      <Card elevated className="space-y-4 p-6">
        <p className="text-xs text-[var(--text-secondary)]">
          {isAgentScoped
            ? t(
                `فضای کاری فعال: ${workspaceSlug}. کانال‌های دریافت اعلان و هشدارهای گفتگو را از بخش زیر مدیریت کنید.`,
                `Active workspace: ${workspaceSlug}. Configure notification channels and chat alerts below.`,
              )
            : t(
                `شناسه فضای کاری فعلی: ${workspaceSlug}. برای مدیریت سایت‌ها، دامنه‌های مجاز یا ترجیحات اعلان‌ها از بخش‌های زیر استفاده کنید.`,
                `Current workspace slug: ${workspaceSlug}. Manage sites, allowed domains, or notification preferences below.`,
              )}
        </p>
        <div className="flex flex-wrap gap-2.5">
          {canManageSites ? (
            <Link href={`/w/${workspaceSlug}/sites`}>
              <Button variant="primary">{t("مدیریت سایت‌ها", "Manage Sites")}</Button>
            </Link>
          ) : null}
          <Link href="/settings/notifications">
            <Button variant={canManageSites ? "secondary" : "primary"}>
              {t("ترجیحات اعلان‌ها", "Notification Preferences")}
            </Button>
          </Link>
          {canViewBilling ? (
            <Link href={`/w/${workspaceSlug}/billing`}>
              <Button variant="secondary">{t("وضعیت اشتراک", "Billing Status")}</Button>
            </Link>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
