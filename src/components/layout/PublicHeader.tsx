"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Code2, Globe, Layers, Moon, Sparkles, Sun, Workflow } from "lucide-react";
import { PingDeskLogo } from "@/components/brand/PingDeskLogo";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";

type PublicNavId = "overview" | "features" | "how-it-works" | "install";

interface PublicNavItem {
  readonly id: PublicNavId;
  readonly href: string;
  readonly hash?: string;
  readonly label: string;
  readonly icon: typeof Sparkles;
}

/**
 * Clean Public Website Header with Live Route & Landing Scroll-Spy Indicator.
 * Strictly NO dashboard links, NO pricing tab, and NO mobile sidebar drawer on landing.
 */
export function PublicHeader() {
  const pathname = usePathname();
  const { dict, theme, toggleTheme, locale, toggleLocale } = useApp();
  const [landingSection, setLandingSection] = useState<Exclude<PublicNavId, "install">>("overview");
  const [scrollProgress, setScrollProgress] = useState(0);

  const isLanding = pathname === "/";
  const isInstall = pathname === "/install" || pathname.startsWith("/install/");

  const navItems: readonly PublicNavItem[] = useMemo(
    () => [
      {
        id: "overview",
        href: "/#overview",
        hash: "overview",
        label: dict.nav.home,
        icon: Sparkles,
      },
      {
        id: "features",
        href: "/#features",
        hash: "features",
        label: dict.nav.features,
        icon: Layers,
      },
      {
        id: "how-it-works",
        href: "/#how-it-works",
        hash: "how-it-works",
        label: dict.nav.howItWorks,
        icon: Workflow,
      },
      { id: "install", href: "/install", label: dict.nav.installGuide, icon: Code2 },
    ],
    [dict.nav.features, dict.nav.home, dict.nav.howItWorks, dict.nav.installGuide],
  );

  useEffect(() => {
    let rafId = 0;

    const computeScrollState = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.max(0, Math.min(100, (scrollTop / scrollable) * 100));
      setScrollProgress(pct);

      if (!isLanding) return;

      const howEl = document.getElementById("how-it-works");
      const featuresEl = document.getElementById("features");
      const triggerY = scrollTop + 160;

      if (howEl && triggerY >= howEl.offsetTop) {
        setLandingSection("how-it-works");
      } else if (featuresEl && triggerY >= featuresEl.offsetTop) {
        setLandingSection("features");
      } else {
        setLandingSection("overview");
      }
    };

    const scheduleUpdate = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        computeScrollState();
      });
    };

    const onHashChange = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (hash === "features" || hash === "how-it-works" || hash === "overview") {
        setLandingSection(hash);
      }
      scheduleUpdate();
    };

    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    window.addEventListener("hashchange", onHashChange);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [isLanding, pathname]);

  const activeNav: PublicNavId | null = isInstall ? "install" : isLanding ? landingSection : null;

  const handleNavClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, item: PublicNavItem) => {
      if (!isLanding || !item.hash) return;
      const target = document.getElementById(item.hash);
      if (!target) return;
      e.preventDefault();
      setLandingSection(item.id as Exclude<PublicNavId, "install">);
      if (item.hash === "overview") {
        window.scrollTo({ top: 0, behavior: "smooth" });
        window.history.replaceState(null, "", "/");
      } else {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        window.history.replaceState(null, "", `/#${item.hash}`);
      }
    },
    [isLanding],
  );

  return (
    <header className="sticky inset-bs-0 z-30 border-b border-[var(--border-default)] bg-[var(--bg-canvas)]/88 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          onClick={(e) => {
            if (isLanding) {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
              window.history.replaceState(null, "", "/");
            }
          }}
          className="flex shrink-0 items-center gap-2.5 focus:outline-none"
        >
          <PingDeskLogo size={32} showWordmark />
        </Link>

        {/* Desktop Pill Navigation with Clear Active State */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)]/90 p-1 shadow-xs md:flex"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={(e) => handleNavClick(e, item)}
                aria-current={active ? (item.id === "install" ? "page" : "location") : undefined}
                className={[
                  "relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all duration-200 lg:text-[13px]",
                  active
                    ? "bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)] shadow-xs ring-1 ring-[var(--primary-soft-border)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
                ].join(" ")}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[var(--primary-border)] shadow-[0_0_8px_var(--primary-border)]"
                  />
                ) : (
                  <Icon className="h-3.5 w-3.5 opacity-70" />
                )}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleLocale}
            aria-label={dict.common.language}
            title={dict.common.language}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{locale === "fa" ? "EN" : "FA"}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? dict.common.lightMode : dict.common.darkMode}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link href="/login">
            <Button variant="ghost" size="sm">
              {dict.nav.login}
            </Button>
          </Link>
          <Link href="/register">
            <Button variant="primary" size="sm">
              {dict.nav.getStarted}
            </Button>
          </Link>
        </div>
      </div>

      {/* Compact Inline Pill Bar for Mobile (Zero Drawer / Zero Sidebar) */}
      <nav
        aria-label="Mobile section navigation"
        className="flex items-center gap-1.5 overflow-x-auto border-t border-[var(--border-default)]/70 px-4 py-2 md:hidden"
      >
        {navItems.map((item) => {
          const active = activeNav === item.id;
          return (
            <Link
              key={item.id}
              href={item.href}
              onClick={(e) => handleNavClick(e, item)}
              aria-current={active ? (item.id === "install" ? "page" : "location") : undefined}
              className={[
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all",
                active
                  ? "bg-[var(--primary-soft-bg)] text-[var(--primary-soft-fg)] ring-1 ring-[var(--primary-soft-border)]"
                  : "text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]",
              ].join(" ")}
            >
              {active ? (
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[var(--primary-border)]"
                />
              ) : null}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Subtle Scroll Progress Hairline */}
      <div aria-hidden="true" className="h-[2px] w-full bg-transparent">
        <div
          style={{ width: `${scrollProgress}%` }}
          className="h-full bg-gradient-to-l from-[#22D3EE] via-[#6366F1] to-[#4F46E5] transition-[width] duration-150 ease-out"
        />
      </div>
    </header>
  );
}
