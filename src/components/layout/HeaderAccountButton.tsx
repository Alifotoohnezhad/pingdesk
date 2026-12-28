"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, LogOut } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/DataDisplay";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface SessionAccountInfo {
  readonly fullName: string;
  readonly email: string;
  readonly avatarUrl: string | null;
}

function hasBrowserSupabaseAuthCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => part.trim().startsWith("sb-") && part.includes("auth-token"));
}

export interface FallbackHeaderProfile {
  readonly fullName: string;
  readonly avatarUrl?: string | null;
  readonly status?: "online" | "away" | "offline";
  readonly onOpenProfile: () => void;
  readonly onSignOut: () => void;
}

/**
 * Renders a "ورود / Sign In" button for guests.
 * When authenticated (or when `fallbackProfile` is supplied for an already-signed-in view such as
 * the isolated Agent portal preview), renders the user's circular Avatar (photo if available,
 * otherwise 1-letter or 2-letter first+last initial) plus an inline Logout button.
 * Makes zero network/DB calls for unauthenticated visitors.
 */
export function HeaderAccountButton({
  variant = "primary",
  fallbackProfile,
}: {
  readonly variant?: "primary" | "ghost";
  readonly fallbackProfile?: FallbackHeaderProfile;
}) {
  const router = useRouter();
  const { dict, t, pushToast } = useApp();
  const [account, setAccount] = useState<SessionAccountInfo | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!hasBrowserSupabaseAuthCookie()) return;
    let cancelled = false;

    const loadAccount = async () => {
      try {
        const res = await fetch("/api/v1/settings/profile", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          data?: {
            full_name?: string | null;
            email?: string | null;
            avatar_url?: string | null;
          };
        };
        if (cancelled || !json.success || !json.data) return;
        const email = json.data.email ?? "";
        const fullName =
          (json.data.full_name && json.data.full_name.trim()) || email.split("@")[0] || "";
        if (!fullName && !email) return;
        setAccount({
          fullName,
          email,
          avatarUrl: json.data.avatar_url ?? null,
        });
      } catch {
        // Unauthenticated or unreachable — remain cleanly in guest Login button state
      }
    };

    void loadAccount();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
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
      setAccount(null);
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
    } finally {
      setSigningOut(false);
    }
  };

  if (account) {
    return (
      <div className="flex items-center gap-1.5">
        <Link
          href="/profile"
          title={t(`پروفایل ${account.fullName}`, `${account.fullName}'s Profile`)}
          aria-label={t(
            `باز کردن صفحه پروفایل ${account.fullName}`,
            `Open ${account.fullName}'s profile`,
          )}
          className="group inline-flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5 pe-2.5 transition-all hover:border-[var(--primary-border)] hover:ring-2 hover:ring-[var(--primary-soft-bg)]"
        >
          <Avatar name={account.fullName} src={account.avatarUrl} size="sm" status="online" />
          <span className="hidden max-w-[110px] truncate text-xs font-semibold text-[var(--text-primary)] sm:inline">
            {account.fullName}
          </span>
        </Link>

        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={signingOut}
          title={dict.nav.logout}
          aria-label={dict.nav.logout}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--danger-border)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger-fg)] disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{dict.nav.logout}</span>
        </button>
      </div>
    );
  }

  if (fallbackProfile) {
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={fallbackProfile.onOpenProfile}
          title={t(`پروفایل ${fallbackProfile.fullName}`, `${fallbackProfile.fullName}'s Profile`)}
          aria-label={t(
            `باز کردن صفحه پروفایل ${fallbackProfile.fullName}`,
            `Open ${fallbackProfile.fullName}'s profile`,
          )}
          className="group inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5 pe-2.5 transition-all hover:border-[var(--primary-border)] hover:ring-2 hover:ring-[var(--primary-soft-bg)]"
        >
          <Avatar
            name={fallbackProfile.fullName}
            src={fallbackProfile.avatarUrl ?? null}
            size="sm"
            status={fallbackProfile.status ?? "online"}
          />
          <span className="hidden max-w-[110px] truncate text-xs font-semibold text-[var(--text-primary)] sm:inline">
            {fallbackProfile.fullName}
          </span>
        </button>

        <button
          type="button"
          onClick={fallbackProfile.onSignOut}
          title={dict.nav.logout}
          aria-label={dict.nav.logout}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--danger-border)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger-fg)]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{dict.nav.logout}</span>
        </button>
      </div>
    );
  }

  return (
    <Link href="/login">
      <Button
        variant={variant}
        size="sm"
        leftIcon={variant === "primary" ? <LogIn className="h-3.5 w-3.5" /> : undefined}
      >
        {dict.nav.login}
      </Button>
    </Link>
  );
}
