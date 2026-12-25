"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Building2,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Globe,
  Inbox,
  Info,
  MessageSquare,
  Palette,
  Plus,
  Settings2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Star,
  Terminal,
  TrendingUp,
  Users,
  Wrench,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Badge, Breadcrumb, Card, Progress } from "@/components/ui/DataDisplay";
import { Input, Switch } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Overlays";
import type {
  AnalyticsServerData,
  BillingServerData,
  DiagnosticsServerData,
  NotificationServerItem,
  WorkspaceListItem,
  WorkspaceOverviewServerData,
  WorkspaceSiteItem,
} from "@/lib/data/server-loaders";

export function WorkspaceOverviewClient({ data }: { readonly data: WorkspaceOverviewServerData }) {
  const { locale, t } = useApp();
  const { workspaceSlug, defaultSiteId } = data;
  const fmt = (n: number) =>
    locale === "fa" ? n.toLocaleString("fa-IR") : n.toLocaleString("en-US");

  const quickActions = [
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
      badge: t(`v${data.widgetVersion} منتشرشده`, `v${data.widgetVersion} published`),
    },
    {
      title: t("تیم و دپارتمان‌ها", "Team & Departments"),
      desc: t(
        "فعال‌سازی دپارتمان‌ها با چک‌باکس و تعیین کارشناس مجزا",
        "Toggle departments safely via checkboxes and assign dedicated specialists",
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
        "کپی اسکریپت زیر ۳ کیلوبایت و مدیریت دامنه‌های مجاز",
        "Copy your sub-3KB embed script and manage strict allowed domains",
      ),
      href: `/w/${workspaceSlug}/s/${defaultSiteId}/diagnostics`,
      icon: Wrench,
      badge: t("دامنه امن", "Domain verified"),
    },
  ];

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
              "خلاصه وضعیت گفتگوهای زنده، سلامت SLA و دسترسی سریع به ابزارهای مدیریت سایت.",
              "Real-time summary of active conversations, SLA health, and site management tools.",
            )}
          </p>
        </div>
        <Link
          href={`/w/${workspaceSlug}/s/${defaultSiteId}/inbox`}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-bg)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--primary-hover)]"
        >
          <Inbox className="h-4 w-4" />
          {t("ورود به صندوق گفتگو", "Open Live Inbox")}
        </Link>
      </div>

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
            value: t(
              `${fmt(data.avgFirstResponseSeconds)} ثانیه`,
              `${data.avgFirstResponseSeconds}s`,
            ),
            icon: Clock,
            tone: "success" as const,
          },
          {
            label: t("رضایت مشتریان", "Customer CSAT"),
            value: `${fmt(data.csatPercent)}${locale === "fa" ? "٪" : "%"}`,
            icon: BarChart3,
            tone: "info" as const,
          },
          {
            label: t("وضعیت امنیت RLS", "RLS Security"),
            value: t("فعال", "Active"),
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
                {t("به‌روز", "Up to date")}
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
                  {t("باز کردن بخش", "Open section")}
                  <ArrowLeft className="h-3.5 w-3.5 ltr:rotate-180" />
                </span>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function WorkspaceSitesClient({
  workspaceSlug,
  initialSites,
}: {
  readonly workspaceSlug: string;
  readonly initialSites: readonly WorkspaceSiteItem[];
}) {
  const { locale, t, pushToast } = useApp();
  const [sites, setSites] = useState<readonly WorkspaceSiteItem[]>(initialSites);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");

  const addSite = () => {
    if (!name.trim()) return;
    const id = `site-${Date.now().toString(36)}`;
    const trimmed = name.trim();
    setSites((prev) => [
      ...prev,
      {
        id,
        nameFa: trimmed,
        nameEn: trimmed,
        domain: domain.trim() || "example.com",
        key: `pk_live_${Math.random().toString(36).slice(2, 12)}`,
        active: true,
      },
    ]);
    setName("");
    setDomain("");
    setOpen(false);
    pushToast({
      title: t("سایت جدید با کلید اختصاصی ایجاد شد", "New site created with dedicated Site Key"),
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: t("مدیریت سایت‌ها", "Sites") },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">
            {t("وب‌سایت‌های متصل به این فضای کاری", "Websites Connected to This Workspace")}
          </h1>
        </div>
        <Button
          variant="primary"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setOpen(true)}
        >
          {t("افزودن سایت جدید", "Add New Site")}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {sites.map((s) => (
          <Card key={s.id} elevated className="flex flex-col justify-between gap-4 p-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-base font-bold">
                  <Globe className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                  {locale === "fa" ? s.nameFa : s.nameEn}
                </span>
                <Badge tone={s.active ? "success" : "neutral"} dot>
                  {s.active ? t("فعال", "Active") : t("آرشیو", "Archived")}
                </Badge>
              </div>
              <p dir="ltr" className="mt-2 font-mono text-xs text-[var(--text-secondary)]">
                {s.domain}
              </p>
              <p dir="ltr" className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                Site Key: {s.key}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-[var(--border-default)] pt-3">
              <Link href={`/w/${workspaceSlug}/s/${s.id}/inbox`}>
                <Button variant="soft" size="sm">
                  {t("صندوق گفتگو", "Live Inbox")}
                </Button>
              </Link>
              <Link href={`/w/${workspaceSlug}/s/${s.id}/studio`}>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Settings2 className="h-3.5 w-3.5" />}
                >
                  {t("استودیو ویجت", "Widget Studio")}
                </Button>
              </Link>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t("ثبت وب‌سایت جدید", "Register New Website")}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
              {t("انصراف", "Cancel")}
            </Button>
            <Button variant="primary" size="sm" onClick={addSite}>
              {t("ساخت سایت", "Create Site")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label={t("نام وب‌سایت", "Website Name")}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label={t("دامنه مجاز", "Allowed Domain")}
            dir="ltr"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="app.example.com"
            className="font-mono"
          />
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
  const { locale, t, pushToast } = useApp();
  const [workspaces, setWorkspaces] = useState<readonly WorkspaceListItem[]>(initialWorkspaces);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  const createWorkspace = () => {
    if (!name.trim() || !slug.trim()) return;
    const trimmed = name.trim();
    setWorkspaces((prev) => [
      ...prev,
      {
        id: `ws-${Date.now()}`,
        nameFa: trimmed,
        nameEn: trimmed,
        slug: slug.trim().toLowerCase(),
        role: "OWNER",
        sitesCount: 1,
      },
    ]);
    setName("");
    setSlug("");
    setOpen(false);
    pushToast({
      title: t("فضای کاری جدید ایجاد شد", "New workspace created"),
      variant: "success",
    });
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
            {t("مدیریت فضاهای کاری (Workspaces)", "Manage Workspaces")}
          </h1>
        </div>
        <Button
          variant="primary"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setOpen(true)}
        >
          {t("ایجاد Workspace جدید", "New Workspace")}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {workspaces.map((ws) => (
          <Card key={ws.id} elevated className="flex flex-col justify-between gap-4 p-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]">
                  <Building2 className="h-5 w-5" />
                </span>
                <Badge tone="primary">{ws.role}</Badge>
              </div>
              <h2 className="mt-4 text-base font-bold">
                {locale === "fa" ? ws.nameFa : ws.nameEn}
              </h2>
              <p dir="ltr" className="mt-1 font-mono text-xs text-[var(--text-muted)]">
                /w/{ws.slug}
              </p>
            </div>
            <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-3 text-xs">
              <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--success-fg)]" />
                {t(`${ws.sitesCount} سایت ایزوله`, `${ws.sitesCount} isolated sites`)}
              </span>
              <Link
                href={`/w/${ws.slug}`}
                className="inline-flex items-center gap-1 font-semibold text-[var(--primary-soft-fg)] hover:underline"
              >
                <span>{t("ورود", "Open")}</span>
                <ArrowLeft className="h-3.5 w-3.5 ltr:rotate-180" />
              </Link>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t("ساخت فضای کاری جدید", "Create New Workspace")}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
              {t("انصراف", "Cancel")}
            </Button>
            <Button variant="primary" size="sm" onClick={createWorkspace}>
              {t("ایجاد", "Create")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label={t("نام فضای کاری", "Workspace Name")}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label={t("شناسه یکتا (Slug)", "Unique Slug")}
            dir="ltr"
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            className="font-mono"
          />
        </div>
      </Modal>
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
  const { locale, t } = useApp();
  const [items, setItems] = useState<readonly NotificationServerItem[]>(initialItems);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: t("مرکز اعلان‌ها", "Notifications") },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">
            {t("مرکز اعلان‌ها (Notification Center)", "Notification Center")}
          </h1>
        </div>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<CheckCheck className="h-4 w-4" />}
          onClick={() => setItems((prev) => prev.map((i) => ({ ...i, read: true })))}
        >
          {t("علامت‌گذاری همه به‌عنوان خوانده‌شده", "Mark all as read")}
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
                  <p className="text-sm font-bold">{locale === "fa" ? n.titleFa : n.titleEn}</p>
                  {!n.read ? <Badge tone="primary">{t("جدید", "New")}</Badge> : null}
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {locale === "fa" ? n.bodyFa : n.bodyEn}
                </p>
              </div>
            </div>
            <span className="flex shrink-0 items-center gap-1 text-[11px] text-[var(--text-muted)]">
              <Clock className="h-3 w-3" />
              {locale === "fa" ? n.timeFa : n.timeEn}
            </span>
          </div>
        ))}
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
  const { locale, t } = useApp();
  const fmt = (n: number) =>
    locale === "fa" ? n.toLocaleString("fa-IR") : n.toLocaleString("en-US");

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: workspaceSlug, href: `/w/${workspaceSlug}` },
            { label: t("اشتراک و مصرف", "Plan & Usage") },
          ]}
        />
        <h1 className="mt-2 text-2xl font-extrabold">
          {t("اشتراک و مصرف منابع فضای کاری", "Workspace Plan & Resource Usage")}
        </h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {t(
            "معماری جداول subscription_plans، workspace_subscriptions و usage_records برای اتصال به درگاه پرداخت واقعی آماده است.",
            "Database tables subscription_plans, workspace_subscriptions, and usage_records are wired for production billing webhooks.",
          )}
        </p>
      </div>

      <Card elevated className="space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]">
              <CreditCard className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold">
                {t(
                  `پلن فعلی: ${billing.planCode} (شروع رایگان)`,
                  `Current Plan: ${billing.planCode} (Starter)`,
                )}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {t(
                  `تا ${fmt(billing.sitesLimit)} سایت، ${fmt(billing.agentsLimit)} پشتیبان هم‌زمان و ${fmt(billing.monthlyChatsLimit)} گفتگوی ماهانه`,
                  `Up to ${billing.sitesLimit} sites, ${billing.agentsLimit} concurrent agents, and ${billing.monthlyChatsLimit} monthly chats`,
                )}
              </p>
            </div>
          </div>
          <Badge tone="success" dot>
            ACTIVE
          </Badge>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Progress
            label={t(
              `سایت‌های فعال (${fmt(billing.sitesUsed)} از ${fmt(billing.sitesLimit)})`,
              `Active Sites (${billing.sitesUsed} of ${billing.sitesLimit})`,
            )}
            value={Math.round((billing.sitesUsed / Math.max(1, billing.sitesLimit)) * 100)}
            tone="warning"
          />
          <Progress
            label={t(
              `اعضای تیم (${fmt(billing.agentsUsed)} از ${fmt(billing.agentsLimit)})`,
              `Team Members (${billing.agentsUsed} of ${billing.agentsLimit})`,
            )}
            value={Math.round((billing.agentsUsed / Math.max(1, billing.agentsLimit)) * 100)}
            tone="primary"
          />
          <Progress
            label={t(
              `گفتگوهای ماهانه (${fmt(billing.monthlyChatsUsed)} از ${fmt(billing.monthlyChatsLimit)})`,
              `Monthly Chats (${billing.monthlyChatsUsed} of ${billing.monthlyChatsLimit})`,
            )}
            value={Math.round(
              (billing.monthlyChatsUsed / Math.max(1, billing.monthlyChatsLimit)) * 100,
            )}
            tone="success"
          />
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--info-border)] bg-[var(--info-bg)] p-3.5 text-xs text-[var(--info-fg)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {t(
              "ارتقای پلن به PRO یا ENTERPRISE پس از اتصال وب‌هوک درگاه پرداخت رسمی فعال می‌شود.",
              "Upgrading to PRO or ENTERPRISE activates automatically once your payment provider webhook is connected.",
            )}
          </span>
        </div>
      </Card>
    </div>
  );
}

export function WorkspaceSettingsClient({ workspaceSlug }: { readonly workspaceSlug: string }) {
  const { locale, t, pushToast } = useApp();
  const [wsName, setWsName] = useState(
    locale === "fa" ? "تیم پشتیبانی PingDesk" : "PingDesk Support Team",
  );
  const [strictDomainCheck, setStrictDomainCheck] = useState(true);
  const [auditRetention, setAuditRetention] = useState(true);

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
          {t("تنظیمات و امنیت فضای کاری", "Workspace Settings & Security")}
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card elevated className="space-y-4 p-5 lg:col-span-7">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Sliders className="h-4 w-4 text-[var(--primary-soft-fg)]" />
            {t("مشخصات عمومی Workspace", "General Workspace Settings")}
          </h2>
          <Input
            label={t("نام فضای کاری", "Workspace Name")}
            value={wsName}
            onChange={(e) => setWsName(e.target.value)}
          />
          <Switch
            label={t(
              "اعمال سخت‌گیرانه Origin & Allowed Domains",
              "Strict Origin & Allowed Domains Enforcement",
            )}
            description={t(
              "مسدودسازی درخواست‌های ویجت از دامنه‌های ثبت‌نشده",
              "Block widget embed requests coming from unregistered origins",
            )}
            checked={strictDomainCheck}
            onChange={setStrictDomainCheck}
          />
          <Switch
            label={t("ثبت کامل Audit Logs", "Full Audit Log Retention")}
            description={t(
              "ثبت تمام تغییرات نقش‌ها، نشست‌ها و انتشار نسخه‌های ویجت",
              "Record every RBAC change, session event, and widget release",
            )}
            checked={auditRetention}
            onChange={setAuditRetention}
          />
          <Button
            variant="primary"
            onClick={() =>
              pushToast({
                title: t("تنظیمات فضای کاری ذخیره شد", "Workspace settings saved"),
                variant: "success",
              })
            }
          >
            {t("ذخیره تنظیمات", "Save Settings")}
          </Button>
        </Card>

        <Card elevated className="space-y-3 p-5 lg:col-span-5">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Shield className="h-4 w-4 text-[var(--success-fg)]" />
            {t("تنظیمات حساب شخصی و امنیت", "Personal Account & Security")}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {t(
              "برای تغییر عکس پروفایل، رمز عبور، زبان، تم، نشست‌های فعال یا فعال‌سازی TOTP MFA به بخش تنظیمات حساب بروید:",
              "Manage your profile avatar, password, interface language, theme, active sessions, and TOTP MFA:",
            )}
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <Link href="/settings/profile">
              <Button variant="secondary" className="w-full justify-start">
                {t("پروفایل، رمز عبور، تم و زبان", "Profile, Password, Theme & Language")}
              </Button>
            </Link>
            <Link href="/settings/security/mfa">
              <Button variant="secondary" className="w-full justify-start">
                {t("احراز هویت دو مرحله‌ای TOTP (MFA)", "Two-Factor Authenticator (TOTP MFA)")}
              </Button>
            </Link>
            <Link href="/settings/security/sessions">
              <Button variant="secondary" className="w-full justify-start">
                {t("مدیریت نشست‌های فعال", "Active Sessions Management")}
              </Button>
            </Link>
            <Link href="/settings/notifications">
              <Button variant="secondary" className="w-full justify-start">
                {t("تنظیمات اعلان‌ها", "Notification Preferences")}
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function SiteAnalyticsClient({
  workspaceSlug,
  analytics,
}: {
  readonly workspaceSlug: string;
  readonly analytics: AnalyticsServerData;
}) {
  const { locale, t } = useApp();
  const fmt = (n: number) =>
    locale === "fa" ? n.toLocaleString("fa-IR") : n.toLocaleString("en-US");

  const dayLabels =
    locale === "fa"
      ? ["شنبه", "یک‌شنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه"]
      : ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];

  const maxVal = Math.max(1, ...analytics.dailyCounts);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Breadcrumb
            items={[
              { label: workspaceSlug, href: `/w/${workspaceSlug}` },
              { label: t("آنالیتیکس و SLA", "Analytics & SLA") },
            ]}
          />
          <h1 className="mt-2 text-2xl font-extrabold">
            {t("گزارش عملکرد پشتیبانی و SLA", "Support Performance & SLA Analytics")}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t(
              "شاخص‌های زمان اولین پاسخ (FRT)، رضایت مشتریان (CSAT) و حجم گفتگو به تفکیک دپارتمان.",
              "Track First Response Time (FRT), CSAT scores, SLA compliance, and volume by department.",
            )}
          </p>
        </div>
        <Badge tone="info">
          {t("API متصل: /api/v1/analytics", "Connected: /api/v1/analytics")}
        </Badge>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: t("کل گفتگوهای هفته", "Weekly Conversations"),
            val: fmt(analytics.totalWeeklyChats),
            delta: `+${fmt(analytics.weeklyDeltaPct)}${locale === "fa" ? "٪" : "%"}`,
            icon: MessageSquare,
            tone: "primary" as const,
          },
          {
            label: t("میانگین اولین پاسخ (FRT)", "Avg. First Response (FRT)"),
            val: t(
              `${fmt(analytics.avgFirstResponseSeconds)} ثانیه`,
              `${analytics.avgFirstResponseSeconds}s`,
            ),
            delta: t("هدف < ۶۰s", "Target < 60s"),
            icon: Clock,
            tone: "success" as const,
          },
          {
            label: t("نرخ رعایت SLA", "SLA Compliance Rate"),
            val: `${analytics.slaCompliancePct}%`,
            delta: "+2.1%",
            icon: CheckCircle2,
            tone: "success" as const,
          },
          {
            label: t("رضایت مشتری (CSAT)", "Customer CSAT"),
            val: `${analytics.csatScore} / 5`,
            delta: t(`${fmt(analytics.csatVotes)} رأی`, `${analytics.csatVotes} ratings`),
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
        <Card elevated className="p-5 lg:col-span-7">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <TrendingUp className="h-4 w-4 text-[var(--primary-soft-fg)]" />
                {t("روند روزانه گفتگوها (۷ روز اخیر)", "Daily Conversation Volume (Last 7 Days)")}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {t(
                  "نمودار سبک بدون بار اضافی روی باندل جاوااسکریپت",
                  "Zero-dependency lightweight chart with instant SSR hydration",
                )}
              </p>
            </div>
          </div>

          <div className="grid h-56 grid-cols-7 items-end gap-3 pt-4">
            {analytics.dailyCounts.map((count, idx) => {
              const heightPct = Math.round((count / maxVal) * 100);
              const day = dayLabels[idx] ?? `D${idx + 1}`;
              return (
                <div key={day} className="flex h-full flex-col items-center justify-end gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                    {count}
                  </span>
                  <div className="flex h-full w-full items-end rounded-xl bg-[var(--bg-subtle)] p-1">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className="w-full rounded-lg bg-gradient-to-t from-[#4F46E5] to-[#22D3EE] transition-all"
                    />
                  </div>
                  <span className="text-[10px] text-[var(--text-muted)]">{day}</span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card elevated className="space-y-4 p-5 lg:col-span-5">
          <h2 className="text-sm font-bold">
            {t("توزیع بار و SLA بر اساس دپارتمان", "Workload & SLA by Department")}
          </h2>
          {analytics.departmentSla.map((dept) => (
            <Progress
              key={dept.nameEn}
              label={`${dept.emoji} ${locale === "fa" ? dept.nameFa : dept.nameEn} (${t(
                `${fmt(dept.chats)} گفتگو`,
                `${dept.chats} chats`,
              )})`}
              value={dept.slaPct}
              tone={dept.tone}
            />
          ))}
        </Card>
      </div>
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
  const [domains, setDomains] = useState<readonly string[]>(diagnostics.allowedDomains);
  const [newDomain, setNewDomain] = useState("");
  const [copied, setCopied] = useState(false);

  const scriptTag = `<script src="${diagnostics.hostUrl}/widget.js" data-site="${diagnostics.siteKey}" async></script>`;

  const addDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned =
      newDomain
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .split("/")[0] ?? "";
    if (!cleaned || domains.includes(cleaned)) return;
    setDomains((prev) => [...prev, cleaned]);
    setNewDomain("");
    pushToast({
      title: t(`دامنه ${cleaned} به لیست مجاز اضافه شد`, `Domain ${cleaned} added to allowlist`),
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumb
          items={[
            { label: workspaceSlug, href: `/w/${workspaceSlug}` },
            { label: t("عیب‌یابی نصب ویجت", "Install Diagnostics") },
          ]}
        />
        <h1 className="mt-2 text-2xl font-extrabold">
          {t("وضعیت نصب و دامنه‌های مجاز ویجت", "Widget Embed Status & Allowed Domains")}
        </h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {t(
            "تنها دامنه‌هایی که اینجا ثبت شوند اجازه بارگذاری ویجت و ارسال پیام به این سایت را دارند.",
            "Only registered domains below are permitted to load your widget and exchange messages.",
          )}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card elevated className="space-y-4 p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Terminal className="h-4 w-4 text-[var(--primary-soft-fg)]" />
              {t("اسکریپت اختصاصی سایت", "Dedicated Site Embed Script")}
            </h2>
            <Badge tone="success" dot>
              {t("widget.js آماده", "widget.js ready")} (<span className="font-mono">&lt;3KB</span>)
            </Badge>
          </div>

          <pre
            dir="ltr"
            className="overflow-x-auto rounded-xl border border-[var(--border-strong)] bg-[#0A0D14] p-4 font-mono text-xs text-slate-200"
          >
            <code>{scriptTag}</code>
          </pre>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-[var(--text-muted)]">
              Site Key: {diagnostics.siteKey}
            </span>
            <Button
              variant="primary"
              size="sm"
              leftIcon={
                copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />
              }
              onClick={async () => {
                await navigator.clipboard.writeText(scriptTag).catch(() => {});
                setCopied(true);
                pushToast({
                  title: t("کد نصب کپی شد", "Embed script copied"),
                  variant: "success",
                });
                window.setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? t("کپی شد", "Copied") : t("کپی اسکریپت", "Copy Script")}
            </Button>
          </div>

          <div className="grid gap-3 pt-2 sm:grid-cols-2">
            {[
              t(
                "هدر CSP frame-ancestors اختصاصی فعال است",
                "Per-site CSP frame-ancestors policy active",
              ),
              t(
                "محدودیت Origin و Referer در API بررسی می‌شود",
                "Origin & Referer validation enforced in API",
              ),
              t("هیچ Cookie شخص ثالثی ساخته نمی‌شود", "Zero third-party cookies required"),
              t("بارگذاری کاملاً Async بدون افت سرعت LCP", "100% async load with zero LCP impact"),
            ].map((check) => (
              <div
                key={check}
                className="flex items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success-fg)]" />
                <span>{check}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card elevated className="space-y-4 p-5 lg:col-span-5">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <ShieldCheck className="h-4 w-4 text-[var(--success-fg)]" />
            {t("دامنه‌های مجاز (Allowed Domains)", "Allowed Domains")}
          </h2>

          <form onSubmit={addDomain} className="flex items-end gap-2">
            <div className="flex-1">
              <Input
                label={t("افزودن دامنه جدید", "Add Allowed Domain")}
                dir="ltr"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="example.com"
                className="font-mono text-xs"
              />
            </div>
            <Button type="submit" variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
              {t("افزودن", "Add")}
            </Button>
          </form>

          <div className="space-y-2">
            {domains.map((dom) => (
              <div
                key={dom}
                className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs"
              >
                <span dir="ltr" className="flex items-center gap-2 font-mono">
                  <Globe className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
                  {dom}
                </span>
                <Badge tone="success">{t("مجاز", "Allowed")}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
