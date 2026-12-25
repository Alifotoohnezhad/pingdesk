"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PingDeskLogo } from "@/components/brand/PingDeskLogo";
import { useApp } from "@/components/providers/AppProviders";

/**
 * Clean Public Website Footer.
 * Contains ONLY public product info, installation guide, and authentication links (no dashboard links).
 */
export function PublicFooter() {
  const { dict } = useApp();

  return (
    <footer className="border-t border-[var(--border-default)] bg-[var(--bg-sidebar)]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-6">
            <PingDeskLogo size={32} showWordmark />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
              {dict.landing.footerDesc}
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1 text-xs text-[var(--text-secondary)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--success-fg)]" />
              <span>Multi-Tenant RLS • Email OTP • Zero-Leak Widget</span>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-bold tracking-wider text-[var(--text-primary)] uppercase">
              {dict.landing.footerProduct}
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[var(--text-muted)]">
              <li>
                <Link href="/#features" className="hover:text-[var(--text-primary)]">
                  {dict.nav.features}
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-[var(--text-primary)]">
                  {dict.nav.howItWorks}
                </Link>
              </li>
              <li>
                <Link href="/install" className="hover:text-[var(--text-primary)]">
                  {dict.nav.installGuide}
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-bold tracking-wider text-[var(--text-primary)] uppercase">
              {dict.landing.footerAccount}
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[var(--text-muted)]">
              <li>
                <Link href="/login" className="hover:text-[var(--text-primary)]">
                  {dict.nav.login}
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-[var(--text-primary)]">
                  {dict.nav.getStarted}
                </Link>
              </li>
              <li>
                <Link href="/forgot-password" className="hover:text-[var(--text-primary)]">
                  {dict.auth.forgotLink}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-[var(--border-default)] pt-6 text-xs text-[var(--text-muted)] sm:flex-row">
          <p>{dict.landing.footerRights}</p>
          <p className="font-mono">PingDesk Platform v2.0</p>
        </div>
      </div>
    </footer>
  );
}
