"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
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
  Palette,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Terminal,
  Trash2,
  Users,
  Wrench,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge, Breadcrumb, Card, Progress } from "@/components/ui/DataDisplay";
import { Input, Switch } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Overlays";
import { hasWorkspacePermission, type TenantRole } from "@/config/permissions";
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
  readonly error?: { readonly message?: string };
}

export function WorkspaceOverviewClient({ data }: { readonly data: WorkspaceOverviewServerData }) {
  const { locale, t } = useApp();
  const { workspaceSlug, defaultSiteId } = data;
  const fmt = (n: number) =>
    locale === "fa" ? n.toLocaleString("fa-IR") : n.toLocaleString("en-US");

  const quickActions = defaultSiteId
    ? [
        {
          title: t("صندوق گفتگوی زنده", "Live Support Inbox"),
          desc: t(
            "پاسخ‌گویی لحظه‌ای به مشتریان با یادداشت داخلی و پاسخ آماده",
            "Answer customer chats in real time with internal notes and slash macros",
          ),
          href: `/w/${workspaceSlug}/s/${defaultSiteId}/inbox`,
          icon: Inbox,
          badge: t(
            `${fmt(data.activeConversationsCount)} گفتگوی فعال`,
            `${data.activeConversationsCount} active chats`,
          ),
        },
        {
          title: t("استودیو ویجت", "Widget Studio"),
          desc: t(
            "تنظیم رنگ HEX/RGB/HSL، مدل لانچر و ماژول‌های ویجت",
            "Customize HEX/RGB/HSL brand colors, launcher styles, and modular toggles",
          ),
          href: `/w/${workspaceSlug}/s/${defaultSiteId}/studio`,
          icon: Palette,
          badge:
            data.widgetVersion > 0
              ? t(`v${data.widgetVersion} منتشرشده`, `v${data.widgetVersion} published`)
              : t("منتشرنشده", "Unpublished"),
        },
        {
          title: t("تیم و دپارتمان‌ها", "Team & Departments"),
          desc: t(
            "فعال‌سازی دپارتمان‌ها و تعیین کارشناس مجزا",
            "Manage site departments and assign dedicated specialists",
          ),
          href: `/w/${workspaceSlug}/s/${defaultSiteId}/team`,
          icon: Users,
          badge: t(
            `${fmt(data.activeDepartmentsCount)} بخش فعال`,
            `${data.activeDepartmentsCount} active`,
          ),
        },
        {
          title: t("عیب‌یابی و کد نصب", "Diagnostics & Embed Code"),
          desc: t(
            "کپی اسکریپت ویجت و مدیریت دامنه‌های مجاز CSP",
            "Copy your embed script and manage strict CSP allowed domains",
          ),
          href: `/w/${workspaceSlug}/s/${defaultSiteId}/diagnostics`,
          icon: Wrench,
          badge: t("تنظیمات دامنه", "Domain rules"),
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge tone="primary" dot>
            {t(`فضای کاری: ${workspaceSlug}`, `Workspace: ${workspaceSlug}`)}
          </Badge>
          <h1 className="mt-2 text-2xl font-extrabold">
            {t("نمای کلی داشبورد پشتیبانی", "Support Dashboard Overview")}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t(
              "خلاصه وضعیت واقعی گفتگوها و دسترسی سریع به ابزارهای مدیریت سایت.",
              "Live summary of active conversations and site management tools.",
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: t("گفتگوهای باز", "Open Conversations"),
                value: fmt(data.openConversationsCount),
                icon: Inbox,
                tone: "primary" as const,
              },
              {
                label: t("میانگین پاسخ اولیه", "Avg. First Response"),
                value:
                  data.avgFirstResponseSeconds !== null
                    ? t(
                        `${fmt(data.avgFirstResponseSeconds)} ثانیه`,
                        `${data.avgFirstResponseSeconds}s`,
                      )
                    : "—",
                icon: Clock,
                tone: "success" as const,
              },
              {
                label: t("رضایت مشتریان", "Customer CSAT"),
                value:
                  data.csatPercent !== null
                    ? `${fmt(data.csatPercent)}${locale === "fa" ? "٪" : "%"}`
                    : "—",
                icon: BarChart3,
                tone: "info" as const,
              },
              {
                label: t("دپارتمان‌های فعال", "Active Departments"),
                value: fmt(data.activeDepartmentsCount),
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
                      {t("باز کردن بخش", "Open section")}
                      <ArrowLeft className="h-3.5 w-3.5 ltr:rotate-180" />
                    </span>
                  </Card>
                </Link>
              );
            })}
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
  const { t, pushToast } = useApp();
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
        const msg =
          json.error?.message ?? t("ساخت سایت جدید ناموفق بود.", "Failed to create site.");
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
        const msg =
          json.error?.message ?? t("تغییر وضعیت سایت ناموفق بود.", "Failed to change site status.");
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
                <Badge tone={s.status === "ACTIVE" ? "success" : "warning"}>{s.status}</Badge>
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
  const { t } = useApp();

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
          onClick={() => router.push("/onboarding")}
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
                  <Badge tone="primary">{ws.role}</Badge>
                </div>
                <p className="font-mono text-xs text-[var(--text-muted)]">/{ws.slug}</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {t(`${ws.sitesCount} وب‌سایت`, `${ws.sitesCount} site(s)`)}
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
          json.error?.message ??
            t("بارگذاری اعلان‌ها ناموفق بود.", "Failed to load notifications."),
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
        const msg =
          json.error?.message ?? t("ثبت وضعیت خوانده‌شده ناموفق بود.", "Failed to mark as read.");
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
          json.error?.message ?? t("بروزرسانی آمار ناموفق بود.", "Failed to refresh analytics."),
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card elevated className="p-5">
            <p className="text-xs text-[var(--text-muted)]">
              {t("کل گفتگوها", "Total Conversations")}
            </p>
            <p className="mt-2 text-2xl font-extrabold">{fmt(analytics.totalConversations)}</p>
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
            <p className="mt-2 text-2xl font-extrabold">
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
            <p className="mt-2 flex items-center gap-1.5 text-2xl font-extrabold">
              <Star className="h-5 w-5 text-amber-400" />
              {analytics.avgCsat !== null ? analytics.avgCsat.toFixed(2) : "—"}
            </p>
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
              {t(`${fmt(analytics.csatCount)} رأی ثبت‌شده`, `${analytics.csatCount} rating(s)`)}
            </p>
          </Card>

          <Card elevated className="p-5">
            <p className="text-xs text-[var(--text-muted)]">
              {t("نرخ حل‌وفصل", "Resolution Rate")}
            </p>
            <p className="mt-2 text-2xl font-extrabold">
              {analytics.totalConversations > 0
                ? `${Math.round((analytics.resolvedConversations / analytics.totalConversations) * 100)}%`
                : "—"}
            </p>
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
  const { t, pushToast } = useApp();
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
        const msg = json.error?.message ?? t("ثبت دامنه ناموفق بود.", "Failed to add domain.");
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
        const msg = json.error?.message ?? t("حذف دامنه ناموفق بود.", "Failed to remove domain.");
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

export function WorkspaceSettingsClient({ workspaceSlug }: { readonly workspaceSlug: string }) {
  const { t } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: workspaceSlug, href: `/w/${workspaceSlug}` },
            { label: t("تنظیمات فضای کاری", "Workspace Settings") },
          ]}
        />
        <h1 className="mt-2 text-2xl font-extrabold">
          {t("تنظیمات فضای کاری", "Workspace Settings")}
        </h1>
      </div>

      <Card elevated className="space-y-4 p-6">
        <p className="text-xs text-[var(--text-secondary)]">
          {t(
            `شناسه فضای کاری فعلی: ${workspaceSlug}. برای مدیریت سایت‌ها، دامنه‌های مجاز یا تنظیمات حساب کاربری از بخش‌های زیر استفاده کنید.`,
            `Current workspace slug: ${workspaceSlug}. Manage sites, allowed domains, or personal account security below.`,
          )}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <Link href={`/w/${workspaceSlug}/sites`}>
            <Button variant="primary">{t("مدیریت سایت‌ها", "Manage Sites")}</Button>
          </Link>
          <Link href="/settings/profile">
            <Button variant="secondary">{t("پروفایل و امنیت حساب", "Profile & Security")}</Button>
          </Link>
          <Link href={`/w/${workspaceSlug}/billing`}>
            <Button variant="secondary">{t("وضعیت اشتراک", "Billing Status")}</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
