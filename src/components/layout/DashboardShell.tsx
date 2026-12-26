"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CreditCard,
  Globe,
  Inbox,
  LayoutDashboard,
  LogOut,
  Moon,
  Palette,
  Search,
  Settings,
  Shield,
  Sun,
  Users,
  Wrench,
} from "lucide-react";
import { PingDeskLogo } from "@/components/brand/PingDeskLogo";
import { useApp } from "@/components/providers/AppProviders";
import { Avatar, Badge } from "@/components/ui/DataDisplay";
import { CommandMenu, type CommandItem } from "@/components/ui/Overlays";

export interface DashboardShellProps {
  readonly workspaceSlug?: string;
  readonly siteId?: string;
  readonly userName?: string | undefined;
  readonly userEmail?: string;
  readonly children: React.ReactNode;
  readonly fullBleed?: boolean;
}

export function DashboardShell({
  workspaceSlug = "",
  siteId = "",
  userName,
  userEmail = "",
  children,
  fullBleed = false,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    dict,
    locale,
    theme,
    toggleLocale,
    toggleTheme,
    t,
    commandOpen,
    setCommandOpen,
    pushToast,
  } = useApp();

  const resolvedUserName = userName?.trim() || userEmail || t("حساب کاربری", "Account");

  const navItems = useMemo(
    () => [
      {
        label: dict.nav.overview,
        href: `/w/${workspaceSlug}`,
        icon: LayoutDashboard,
      },
      {
        label: dict.nav.inbox,
        href: `/w/${workspaceSlug}/s/${siteId}/inbox`,
        icon: Inbox,
        badge: t("زنده", "Live"),
      },
      {
        label: dict.nav.studio,
        href: `/w/${workspaceSlug}/s/${siteId}/studio`,
        icon: Palette,
      },
      {
        label: dict.nav.team,
        href: `/w/${workspaceSlug}/s/${siteId}/team`,
        icon: Users,
      },
      {
        label: dict.nav.analytics,
        href: `/w/${workspaceSlug}/s/${siteId}/analytics`,
        icon: BarChart3,
      },
      {
        label: dict.nav.diagnostics,
        href: `/w/${workspaceSlug}/s/${siteId}/diagnostics`,
        icon: Wrench,
      },
    ],
    [dict, t, workspaceSlug, siteId],
  );

  const workspaceNavItems = useMemo(
    () => [
      { label: dict.nav.sites, href: `/w/${workspaceSlug}/sites`, icon: Globe },
      { label: dict.nav.workspaces, href: `/w/${workspaceSlug}/workspaces`, icon: Building2 },
      { label: dict.nav.notifications, href: `/w/${workspaceSlug}/notifications`, icon: Bell },
      { label: dict.nav.billing, href: `/w/${workspaceSlug}/billing`, icon: CreditCard },
      { label: dict.nav.settings, href: `/w/${workspaceSlug}/settings`, icon: Settings },
    ],
    [dict, workspaceSlug],
  );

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
        id: "/settings/profile",
        label: dict.nav.profile,
        group: t("حساب کاربری", "Account"),
        icon: <Settings className="h-4 w-4" />,
        onSelect: () => router.push("/settings/profile"),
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
    } catch {
      pushToast({
        title: t("خطا در ارتباط با سرور هنگام خروج", "Network error signing out"),
        variant: "danger",
      });
    }
  };

  return (
    <div className="flex min-h-dvh w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar (Logical border-e) */}
      <aside className="hidden w-64 shrink-0 flex-col border-e border-[var(--border-default)] bg-[var(--bg-sidebar)] lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-default)] px-4">
          <Link href={`/w/${workspaceSlug}`}>
            <PingDeskLogo size={30} showWordmark />
          </Link>
          <Badge tone="primary" dot>
            {workspaceSlug}
          </Badge>
        </div>

        {/* Command Palette Trigger */}
        <div className="p-3">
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

        {/* Primary Site Navigation */}
        <nav
          aria-label="Workspace navigation"
          className="flex-1 space-y-6 overflow-y-auto px-3 py-2"
        >
          <div className="space-y-1">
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
                    "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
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

          <div className="space-y-1">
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

        {/* Quick Language & Theme Switcher inside Support Panel */}
        <div className="flex items-center gap-2 border-t border-[var(--border-default)] px-3 pt-3">
          <button
            type="button"
            onClick={toggleLocale}
            aria-label={dict.common.language}
            className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <Globe className="h-3.5 w-3.5 text-[var(--primary-soft-fg)]" />
            <span>{locale === "fa" ? "English (EN)" : "فارسی (FA)"}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? dict.common.lightMode : dict.common.darkMode}
            title={theme === "dark" ? dict.common.lightMode : dict.common.darkMode}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Clean User Profile Card (Clicking navigates to /settings/profile; inline Logout button) */}
        <div className="p-3">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-2.5 transition-colors hover:border-[var(--border-strong)]">
            <Link href="/settings/profile" className="flex min-w-0 flex-1 items-center gap-2.5">
              <Avatar name={resolvedUserName} status="online" size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[var(--text-primary)]">
                  {resolvedUserName}
                </p>
                <p className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                  {userEmail}
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title={dict.nav.logout}
              aria-label={dict.nav.logout}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-bg)] hover:text-[var(--danger-fg)]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile & Tablet Top Bar */}
        <header className="sticky inset-bs-0 z-20 flex h-14 items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-sidebar)]/90 px-4 backdrop-blur-md lg:hidden">
          <Link href={`/w/${workspaceSlug}`}>
            <PingDeskLogo size={30} showWordmark />
          </Link>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={dict.common.language}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-xs font-medium text-[var(--text-secondary)]"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{locale === "fa" ? "EN" : "FA"}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? dict.common.lightMode : dict.common.darkMode}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label={dict.common.search}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            >
              <Search className="h-4 w-4" />
            </button>
            <Link
              href={`/w/${workspaceSlug}/notifications`}
              aria-label={dict.nav.notifications}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <Link href="/settings/profile" aria-label={dict.nav.profile}>
              <Avatar name={resolvedUserName} status="online" size="sm" />
            </Link>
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
            { label: dict.nav.overview, href: `/w/${workspaceSlug}`, icon: LayoutDashboard },
            { label: dict.nav.inbox, href: `/w/${workspaceSlug}/s/${siteId}/inbox`, icon: Inbox },
            {
              label: dict.nav.studio,
              href: `/w/${workspaceSlug}/s/${siteId}/studio`,
              icon: Palette,
            },
            { label: dict.nav.team, href: `/w/${workspaceSlug}/s/${siteId}/team`, icon: Users },
            {
              label: dict.nav.analytics,
              href: `/w/${workspaceSlug}/s/${siteId}/analytics`,
              icon: Activity,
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
