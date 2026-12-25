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

export interface DashboardShellProps {
  readonly workspaceSlug?: string;
  readonly siteId?: string;
  readonly userName?: string;
  readonly userEmail?: string;
  readonly children: React.ReactNode;
  readonly fullBleed?: boolean;
}

export function DashboardShell({
  workspaceSlug = "acme",
  siteId = "default-site",
  userName = "علی فتوحی",
  userEmail = "admin@pingdesk.app",
  children,
  fullBleed = false,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { dict, commandOpen, setCommandOpen, pushToast } = useApp();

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
        badge: "Live",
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
    [dict, workspaceSlug, siteId],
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
        group: "سایت فعال",
        icon: <n.icon className="h-4 w-4" />,
        onSelect: () => router.push(n.href),
      })),
      ...workspaceNavItems.map((n) => ({
        id: n.href,
        label: n.label,
        group: "فضای کاری",
        icon: <n.icon className="h-4 w-4" />,
        onSelect: () => router.push(n.href),
      })),
      {
        id: "/settings/profile",
        label: dict.nav.profile,
        group: "حساب کاربری",
        icon: <Settings className="h-4 w-4" />,
        onSelect: () => router.push("/settings/profile"),
      },
      {
        id: "/settings/security/mfa",
        label: dict.nav.security,
        group: "امنیت",
        icon: <Shield className="h-4 w-4" />,
        onSelect: () => router.push("/settings/security/mfa"),
      },
    ],
    [navItems, workspaceNavItems, dict, router],
  );

  const handleLogout = async () => {
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
    } catch {
      // Proceed to login redirect cleanly
    }
    pushToast({ title: "با موفقیت از حساب خارج شدید", variant: "info" });
    router.push("/login");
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
              پشتیبانی سایت
            </p>
            {navItems.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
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
              مدیریت فضای کاری
            </p>
            {workspaceNavItems.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={[
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-all",
                    active
                      ? "bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)]"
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

        {/* Clean User Profile Card (Clicking navigates to /settings/profile; inline Logout button) */}
        <div className="border-t border-[var(--border-default)] p-3">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-2.5 transition-colors hover:border-[var(--border-strong)]">
            <Link href="/settings/profile" className="flex min-w-0 flex-1 items-center gap-2.5">
              <Avatar name={userName} status="online" size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[var(--text-primary)]">{userName}</p>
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
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Search"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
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
              <Avatar name={userName} status="online" size="sm" />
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
