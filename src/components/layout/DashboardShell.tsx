"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  CreditCard,
  Globe,
  Inbox,
  LayoutDashboard,
  LogOut,
  Palette,
  Search,
  Settings,
  Shield,
  Users,
  Wrench,
} from "lucide-react";
import { PingDeskLogo } from "@/components/brand/PingDeskLogo";
import { useApp } from "@/components/providers/AppProviders";
import { Avatar, Badge } from "@/components/ui/DataDisplay";
import { CommandMenu, type CommandItem } from "@/components/ui/Overlays";
import { hasSitePermission, hasWorkspacePermission, type TenantRole } from "@/config/permissions";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export interface DashboardShellProps {
  readonly workspaceSlug?: string;
  readonly siteId?: string;
  readonly userName?: string | undefined;
  readonly userEmail?: string;
  readonly userAvatarUrl?: string | null;
  readonly userRole?: TenantRole | null;
  readonly children: React.ReactNode;
  readonly fullBleed?: boolean;
}

export function DashboardShell({
  workspaceSlug = "",
  siteId = "",
  userName,
  userEmail = "",
  userAvatarUrl = null,
  userRole = null,
  children,
  fullBleed = false,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { dict, t, commandOpen, setCommandOpen, pushToast } = useApp();

  const resolvedUserName = userName?.trim() || userEmail || t("حساب کاربری", "Account");
  const isAgentScoped = userRole === "AGENT" || userRole === "VIEWER";
  const canManageWidget = userRole ? hasSitePermission(userRole, "studio:publish") : !isAgentScoped;
  const canManageDept = userRole
    ? hasSitePermission(userRole, "department:manage")
    : !isAgentScoped;
  const canManageDomains = userRole
    ? hasWorkspacePermission(userRole, "security:manage")
    : !isAgentScoped;
  const canManageBilling = userRole
    ? hasWorkspacePermission(userRole, "billing:read")
    : !isAgentScoped;

  const navItems = useMemo(() => {
    const items: Array<{
      label: string;
      href: string;
      icon: typeof LayoutDashboard;
      badge?: string;
    }> = [
      {
        label: isAgentScoped
          ? t("نمای کلی و آمار من", "My Overview & Stats")
          : t("نمای کلی و آمار", "Overview & Analytics"),
        href: `/w/${workspaceSlug}`,
        icon: LayoutDashboard,
      },
      {
        label: isAgentScoped ? t("صندوق گفتگوی من", "My Assigned Inbox") : dict.nav.inbox,
        href: `/w/${workspaceSlug}/s/${siteId}/inbox`,
        icon: Inbox,
        badge: t("زنده", "Live"),
      },
    ];
    if (canManageWidget) {
      items.push({
        label: dict.nav.studio,
        href: `/w/${workspaceSlug}/s/${siteId}/studio`,
        icon: Palette,
      });
    }
    if (canManageDept) {
      items.push({
        label: dict.nav.team,
        href: `/w/${workspaceSlug}/s/${siteId}/team`,
        icon: Users,
      });
    }
    if (canManageDomains) {
      items.push({
        label: dict.nav.diagnostics,
        href: `/w/${workspaceSlug}/s/${siteId}/diagnostics`,
        icon: Wrench,
      });
    }
    return items;
  }, [
    dict,
    t,
    workspaceSlug,
    siteId,
    isAgentScoped,
    canManageWidget,
    canManageDept,
    canManageDomains,
  ]);

  const workspaceNavItems = useMemo(() => {
    if (isAgentScoped) {
      return [
        {
          label: t("تنظیمات شخصی", "Personal Settings"),
          href: `/w/${workspaceSlug}/settings`,
          icon: Settings,
        },
      ];
    }
    const items = [
      { label: dict.nav.sites, href: `/w/${workspaceSlug}/sites`, icon: Globe },
      { label: dict.nav.workspaces, href: `/w/${workspaceSlug}/workspaces`, icon: Building2 },
    ];
    if (canManageBilling) {
      items.push({
        label: dict.nav.billing,
        href: `/w/${workspaceSlug}/billing`,
        icon: CreditCard,
      });
    }
    items.push({ label: dict.nav.settings, href: `/w/${workspaceSlug}/settings`, icon: Settings });
    return items;
  }, [dict, t, workspaceSlug, isAgentScoped, canManageBilling]);

  const commandItems = useMemo<CommandItem[]>(
    () => [
      ...navItems.map((n) => ({
        id: n.href,
        label: n.label,
        group: t("سایت فعال", "Active Site"),
        icon: <n.icon className="h-4 w-4" />,
        onSelect: () => router.push(n.href),
      })),
      ...workspaceNavItems.map((n) => ({
        id: n.href,
        label: n.label,
        group: t("فضای کاری", "Workspace"),
        icon: <n.icon className="h-4 w-4" />,
        onSelect: () => router.push(n.href),
      })),
      {
        id: "/profile",
        label: dict.nav.profile,
        group: t("حساب کاربری", "Account"),
        icon: <Settings className="h-4 w-4" />,
        onSelect: () => router.push("/profile"),
      },
      {
        id: "/settings/security/mfa",
        label: dict.nav.security,
        group: t("امنیت", "Security"),
        icon: <Shield className="h-4 w-4" />,
        onSelect: () => router.push("/settings/security/mfa"),
      },
    ],
    [navItems, workspaceNavItems, dict, t, router],
  );

  const handleLogout = async () => {
    try {
      const res = await fetch("/api/v1/auth/logout?scope=local", { method: "POST" });
      try {
        const supabase = getSupabaseBrowserClient();
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Server logout already revoked cookies
      }
      if (!res.ok) {
        pushToast({
          title: t("خروج از حساب ناموفق بود", "Failed to sign out"),
          variant: "danger",
        });
        return;
      }
      pushToast({
        title: t("با موفقیت از حساب خارج شدید", "Signed out successfully"),
        variant: "info",
      });
      router.replace("/login");
      router.refresh();
    } catch {
      pushToast({
        title: t("خطا در ارتباط با سرور هنگام خروج", "Network error signing out"),
        variant: "danger",
      });
    }
  };

  return (
    <div className="flex min-h-dvh w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar (Sticky, full viewport height, zero scroll) */}
      <aside className="sticky inset-bs-0 hidden h-dvh w-64 shrink-0 flex-col overflow-hidden border-e border-[var(--border-default)] bg-[var(--bg-sidebar)] lg:flex">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--border-default)] px-4">
          <Link href={`/w/${workspaceSlug}`}>
            <PingDeskLogo size={30} showWordmark />
          </Link>
          <Badge tone={isAgentScoped ? "success" : "primary"} dot>
            {isAgentScoped ? t("پشتیبان", "AGENT") : workspaceSlug}
          </Badge>
        </div>

        {isAgentScoped ? (
          <div className="shrink-0 border-b border-[var(--border-default)] px-3 py-2">
            <div className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2">
              <p className="text-[11px] font-bold text-[var(--success-fg)]">
                {t("پنل مستقل پشتیبان سایت", "Isolated Site Agent Portal")}
              </p>
              <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                {t(
                  "ایزوله‌شده با RLS • فقط گفتگوهای محول‌شده به شما",
                  "RLS-isolated • Assigned conversations only",
                )}
              </p>
            </div>
          </div>
        ) : null}

        {/* Command Palette Trigger */}
        <div className="shrink-0 p-3">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              <span>{dict.nav.commandHint}</span>
            </span>
            <kbd className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px]">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Primary Site Navigation (Compact, zero sidebar scroll) */}
        <nav
          aria-label="Workspace navigation"
          className="flex-1 space-y-4 overflow-hidden px-3 py-1"
        >
          <div className="space-y-0.5">
            <p className="px-2.5 pb-1 text-[11px] font-semibold text-[var(--text-muted)]">
              {t("پشتیبانی سایت", "Site Support")}
            </p>
            {navItems.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={[
                    "flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition-all",
                    active
                      ? "bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)] ring-1 ring-[var(--primary-soft-border)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                  ].join(" ")}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? <Badge tone="success">{item.badge}</Badge> : null}
                </Link>
              );
            })}
          </div>

          <div className="space-y-0.5 border-t border-[var(--border-default)] pt-3">
            <p className="px-2.5 pb-1 text-[11px] font-semibold text-[var(--text-muted)]">
              {t("مدیریت فضای کاری", "Workspace Management")}
            </p>
            {workspaceNavItems.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={[
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-all",
                    active
                      ? "bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)] ring-1 ring-[var(--primary-soft-border)]"
                      : "text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                  ].join(" ")}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Unified Top Bar (Desktop & Mobile: Notifications Bell + Profile Avatar + Logout) */}
        <header className="sticky inset-bs-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[var(--border-default)] bg-[var(--bg-canvas)]/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2.5">
            <Link href={`/w/${workspaceSlug}`} className="lg:hidden">
              <PingDeskLogo size={28} showWordmark />
            </Link>
            <span className="hidden text-xs font-semibold text-[var(--text-muted)] lg:inline">
              {t(`فضای کاری ${workspaceSlug}`, `Workspace: ${workspaceSlug}`)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label={dict.common.search}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] lg:hidden"
            >
              <Search className="h-4 w-4" />
            </button>
            <Link
              href={`/w/${workspaceSlug}/notifications`}
              aria-label={dict.nav.notifications}
              title={dict.nav.notifications}
              className={[
                "flex h-9 w-9 items-center justify-center rounded-xl border transition-colors",
                pathname === `/w/${workspaceSlug}/notifications`
                  ? "border-[var(--primary-border)] bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]"
                  : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
              ].join(" ")}
            >
              <Bell className="h-4 w-4" />
            </Link>
            <Link
              href="/profile"
              aria-label={dict.nav.profile}
              title={resolvedUserName}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5 pe-2.5 transition-all hover:border-[var(--primary-border)] hover:ring-2 hover:ring-[var(--primary-soft-bg)]"
            >
              <Avatar name={resolvedUserName} src={userAvatarUrl} status="online" size="sm" />
              <span className="hidden max-w-[120px] truncate text-xs font-semibold text-[var(--text-primary)] sm:inline">
                {resolvedUserName}
              </span>
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title={dict.nav.logout}
              aria-label={dict.nav.logout}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--danger-border)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger-fg)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{dict.nav.logout}</span>
            </button>
          </div>
        </header>

        <main
          className={
            fullBleed
              ? "flex min-h-0 flex-1 flex-col pb-16 lg:pb-0"
              : "mx-auto w-full max-w-7xl flex-1 p-4 pb-24 sm:p-6 lg:pb-8"
          }
        >
          {children}
        </main>

        {/* Mobile Sticky Bottom Navigation Bar (UX optimized with Safe Area) */}
        <nav
          aria-label="Mobile navigation"
          className="pb-safe fixed inset-x-0 inset-be-0 z-30 flex items-center justify-around border-t border-[var(--border-default)] bg-[var(--bg-sidebar)]/95 px-2 pt-1.5 backdrop-blur-md lg:hidden"
        >
          {[
            ...navItems.slice(0, 4),
            {
              label: isAgentScoped ? t("تنظیمات", "Settings") : dict.nav.diagnostics,
              href: isAgentScoped
                ? `/w/${workspaceSlug}/settings`
                : `/w/${workspaceSlug}/s/${siteId}/diagnostics`,
              icon: isAgentScoped ? Settings : Wrench,
            },
          ].map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "flex flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 text-[10px] font-medium transition-colors",
                  active ? "text-[var(--primary-soft-fg)]" : "text-[var(--text-muted)]",
                ].join(" ")}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <CommandMenu open={commandOpen} onClose={() => setCommandOpen(false)} items={commandItems} />
    </div>
  );
}
