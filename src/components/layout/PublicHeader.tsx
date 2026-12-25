"use client";

import React from "react";
import Link from "next/link";
import { Globe, Moon, Sun } from "lucide-react";
import { PingDeskLogo } from "@/components/brand/PingDeskLogo";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";

/**
 * Clean Public Website Header.
 * Strictly NO dashboard links, NO pricing tab, and NO mobile sidebar drawer on landing.
 */
export function PublicHeader() {
  const { dict, theme, toggleTheme, locale, toggleLocale } = useApp();

  return (
    <header className="sticky inset-bs-0 z-30 border-b border-[var(--border-default)] bg-[var(--bg-canvas)]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 focus:outline-none">
          <PingDeskLogo size={32} showWordmark />
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
          <Link
            href="/#features"
            className="text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            {dict.nav.features}
          </Link>
          <Link
            href="/#how-it-works"
            className="text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            {dict.nav.howItWorks}
          </Link>
          <Link
            href="/install"
            className="text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            {dict.nav.installGuide}
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLocale}
            aria-label={dict.common.language}
            title={dict.common.language}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{locale === "fa" ? "EN" : "FA"}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? dict.common.lightMode : dict.common.darkMode}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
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
    </header>
  );
}
